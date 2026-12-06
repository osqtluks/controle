-- Aparelhos autorizados (estilo WhatsApp Web).
-- Cada login (sessão do Supabase Auth) só enxerga dados depois de autorizado:
--   • o 1º aparelho vira o CELULAR principal (fica sempre logado; gera códigos de recuperação);
--   • qualquer outro (PC) entra com e-mail+senha e mostra um QR; o celular lê e libera por X minutos (padrão 60);
--   • venceu o prazo → novo QR. Celular pode desconectar qualquer aparelho na hora.
-- Senha rápida (opcional, nos Ajustes): pedida ao abrir o app e depois de X minutos parado, em qualquer aparelho.
--   Guardada só como hash bcrypt (pgcrypto); conferida no banco; 5 erros = espera; 10 erros = aparelho desconectado.
-- A trava vale para TODA requisição à API (pre-request do PostgREST) e para as fotos (Storage).
-- Enquanto o dono não tiver celular cadastrado, nada muda (para não trancar ninguém do lado de fora).

create schema if not exists guarda;
revoke all on schema guarda from public;
grant usage on schema guarda to anon, authenticated;

create table public.acessos (
  session_id uuid primary key references auth.sessions(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  tipo text not null default 'pc' check (tipo in ('celular', 'pc')),
  aparelho text check (aparelho is null or char_length(aparelho) <= 200),
  ip text check (ip is null or char_length(ip) <= 60),
  codigo text unique check (codigo is null or char_length(codigo) between 32 and 80),
  codigo_expira timestamptz,
  pedido_em timestamptz not null default now(),
  aprovado_em timestamptz,
  aprovado_por uuid,
  expira_em timestamptz,
  desbloqueado_ate timestamptz,
  created_at timestamptz not null default now()
);
create index acessos_owner_idx on public.acessos (owner_id);
alter table public.acessos enable row level security;
create policy dono_ler on public.acessos for select to authenticated using (owner_id = (select auth.uid()));
grant select on public.acessos to authenticated;

create table public.acesso_config (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  pc_minutos integer not null default 60 check (pc_minutos between 5 and 1440),
  recuperacao text[] not null default '{}',
  falhas integer not null default 0,
  bloqueado_ate timestamptz,
  pin_hash text,
  pin_minutos integer not null default 5 check (pin_minutos between 1 and 240),
  pin_ao_abrir boolean not null default true,
  pin_falhas integer not null default 0,
  pin_bloqueado_ate timestamptz
);
alter table public.acesso_config enable row level security;
revoke all on public.acesso_config from anon, authenticated; -- só pelas funções

-- Claims do JWT da requisição atual.
create or replace function guarda.claims()
returns jsonb language sql stable set search_path = '' as $$
  select nullif(current_setting('request.jwt.claims', true), '')::jsonb
$$;

-- Essa sessão pode ver dados? (sem celular cadastrado = ainda não configurado = pode)
create or replace function guarda.sessao_ok()
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  c jsonb := guarda.claims();
  v_uid uuid;
  v_sid uuid;
  a acessos;
begin
  if c is null or c ->> 'role' is distinct from 'authenticated' then return true; end if;
  v_uid := nullif(c ->> 'sub', '')::uuid;
  v_sid := nullif(c ->> 'session_id', '')::uuid;
  if v_uid is null then return true; end if;
  select * into a from acessos where session_id = v_sid and owner_id = v_uid;
  -- celular cadastrado: este aparelho tem que estar liberado e no prazo
  if exists (select 1 from acessos where owner_id = v_uid and tipo = 'celular' and aprovado_em is not null)
     and (a.aprovado_em is null or a.expira_em <= now()) then
    return false;
  end if;
  -- senha rápida ligada: tem que estar desbloqueado
  if exists (select 1 from acesso_config where owner_id = v_uid and pin_hash is not null)
     and (a.desbloqueado_ate is null or a.desbloqueado_ate <= now()) then
    return false;
  end if;
  return true;
end;
$$;

-- Roda antes de toda requisição da API. Libera só as funções de entrar/pedir acesso.
create or replace function guarda.checa_requisicao()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(current_setting('request.path', true), '') in
     ('/rpc/acesso_situacao', '/rpc/acesso_pedir', '/rpc/acesso_tornar_celular', '/rpc/acesso_recuperar',
      '/rpc/pin_conferir', '/rpc/pin_trancar') then
    return;
  end if;
  if not guarda.sessao_ok() then
    raise exception 'aparelho não autorizado: libere pelo QR no seu celular' using errcode = '42501';
  end if;
end;
$$;
revoke execute on all functions in schema guarda from public;
grant execute on function guarda.claims(), guarda.sessao_ok(), guarda.checa_requisicao() to anon, authenticated;

alter role authenticator set pgrst.db_pre_request to 'guarda.checa_requisicao';
notify pgrst, 'reload config';

-- Fotos também (o Storage não passa pelo pre-request).
create policy "aparelho autorizado" on storage.objects as restrictive for all to authenticated
  using (guarda.sessao_ok()) with check (guarda.sessao_ok());

create or replace function public.acesso_sessao_atual()
returns uuid language sql stable set search_path = '' as $$
  select nullif(guarda.claims() ->> 'session_id', '')::uuid
$$;

-- Situação deste aparelho.
create or replace function public.acesso_situacao()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  a acessos;
  cf acesso_config;
  v_conf boolean;
begin
  if v_uid is null then raise exception 'sem sessão'; end if;
  select * into a from acessos where session_id = acesso_sessao_atual() and owner_id = v_uid;
  v_conf := exists (select 1 from acessos where owner_id = v_uid and tipo = 'celular' and aprovado_em is not null);
  select * into cf from acesso_config where owner_id = v_uid;
  return jsonb_build_object(
    'configurado', v_conf,
    'autorizado', guarda.sessao_ok(),
    'liberado', not v_conf or (a.aprovado_em is not null and (a.expira_em is null or a.expira_em > now())),
    'tipo', case when a.aprovado_em is not null then a.tipo end,
    'expira_em', a.expira_em,
    'pc_minutos', coalesce(cf.pc_minutos, 60),
    'pin', cf.pin_hash is not null,
    'desbloqueado', cf.pin_hash is null or a.desbloqueado_ate > now(),
    'pin_minutos', coalesce(cf.pin_minutos, 5),
    'pin_ao_abrir', coalesce(cf.pin_ao_abrir, true),
    'pin_bloqueado_ate', cf.pin_bloqueado_ate);
end;
$$;

-- Este aparelho pede acesso: gera um código novo (vale 2 minutos) para virar QR.
create or replace function public.acesso_pedir(p_aparelho text, p_ip text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_sid uuid := acesso_sessao_atual();
  v_cod text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_exp timestamptz := now() + interval '2 minutes';
begin
  if v_uid is null or v_sid is null then raise exception 'sem sessão'; end if;
  insert into acessos (session_id, owner_id, tipo, aparelho, ip, codigo, codigo_expira)
  values (v_sid, v_uid, 'pc', left(p_aparelho, 200), left(p_ip, 60), v_cod, v_exp)
  on conflict (session_id) do update
    set codigo = excluded.codigo, codigo_expira = excluded.codigo_expira, pedido_em = now(),
        aparelho = coalesce(excluded.aparelho, acessos.aparelho), ip = coalesce(excluded.ip, acessos.ip)
  where acessos.owner_id = v_uid;
  return jsonb_build_object('codigo', v_cod, 'expira', v_exp);
end;
$$;

-- O que o celular vê antes de liberar (de onde veio o pedido).
create or replace function public.acesso_ver_pedido(p_codigo text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare a acessos;
begin
  select * into a from acessos where codigo = p_codigo and owner_id = auth.uid() and codigo_expira > now();
  if not found then raise exception 'QR vencido ou de outra conta: gere um novo no outro aparelho'; end if;
  return jsonb_build_object('aparelho', a.aparelho, 'ip', a.ip, 'pedido_em', a.pedido_em,
    'pc_minutos', coalesce((select pc_minutos from acesso_config where owner_id = a.owner_id), 60));
end;
$$;

-- Só o celular principal libera. tipo 'pc' = por X minutos; 'celular' = outro celular de confiança (sem prazo).
create or replace function public.acesso_aprovar(p_codigo text, p_tipo text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_sid uuid := acesso_sessao_atual();
  a acessos;
  v_min integer;
begin
  if p_tipo not in ('pc', 'celular') then raise exception 'tipo inválido'; end if;
  if not exists (select 1 from acessos where session_id = v_sid and owner_id = v_uid and tipo = 'celular' and aprovado_em is not null) then
    raise exception 'só o celular principal libera outros aparelhos';
  end if;
  select * into a from acessos where codigo = p_codigo and owner_id = v_uid and codigo_expira > now() for update;
  if not found then raise exception 'QR vencido ou de outra conta: gere um novo no outro aparelho'; end if;
  select coalesce((select pc_minutos from acesso_config where owner_id = v_uid), 60) into v_min;
  update acessos set tipo = p_tipo, aprovado_em = now(), aprovado_por = v_sid, codigo = null, codigo_expira = null,
    expira_em = case when p_tipo = 'pc' then now() + make_interval(mins => v_min) end
  where session_id = a.session_id;
end;
$$;

-- 1º aparelho: vira o celular principal e recebe 8 códigos de recuperação (mostrados uma vez só).
create or replace function public.acesso_tornar_celular()
returns text[] language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_sid uuid := acesso_sessao_atual();
  v_cods text[] := '{}';
  v_c text;
begin
  if v_uid is null or v_sid is null then raise exception 'sem sessão'; end if;
  if exists (select 1 from acessos where owner_id = v_uid and tipo = 'celular' and aprovado_em is not null) then
    raise exception 'já existe um celular principal: libere este aparelho pelo QR (ou use um código de recuperação)';
  end if;
  for i in 1..8 loop
    v_cods := v_cods || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  end loop;
  insert into acesso_config (owner_id, recuperacao) values (v_uid, (select array_agg(encode(extensions.digest(x, 'sha256'), 'hex')) from unnest(v_cods) x))
  on conflict (owner_id) do update set recuperacao = excluded.recuperacao, falhas = 0, bloqueado_ate = null;
  insert into acessos (session_id, owner_id, tipo, aprovado_em, aprovado_por)
  values (v_sid, v_uid, 'celular', now(), v_sid)
  on conflict (session_id) do update set tipo = 'celular', aprovado_em = now(), expira_em = null, codigo = null, codigo_expira = null;
  return v_cods;
end;
$$;

-- Perdeu o celular: um código de recuperação desconecta TODOS os aparelhos e faz deste o celular principal.
create or replace function public.acesso_recuperar(p_codigo text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_sid uuid := acesso_sessao_atual();
  cf acesso_config;
  v_h text := encode(extensions.digest(upper(trim(coalesce(p_codigo, ''))), 'sha256'), 'hex');
begin
  if v_uid is null or v_sid is null then raise exception 'sem sessão'; end if;
  select * into cf from acesso_config where owner_id = v_uid for update;
  if not found then raise exception 'nenhum código de recuperação cadastrado'; end if;
  if cf.bloqueado_ate > now() then raise exception 'muitas tentativas erradas: tente de novo depois das %', to_char(cf.bloqueado_ate at time zone 'America/Sao_Paulo', 'HH24:MI'); end if;
  if not (v_h = any (cf.recuperacao)) then
    update acesso_config
      set bloqueado_ate = case when falhas + 1 >= 5 then now() + interval '1 hour' else bloqueado_ate end,
          falhas = case when falhas + 1 >= 5 then 0 else falhas + 1 end
    where owner_id = v_uid;
    return; -- o app avisa "código errado" (a exceção desfaria o contador)
  end if;
  -- recuperação também apaga a senha rápida (esqueceu? crie outra nos Ajustes)
  update acesso_config set recuperacao = array_remove(recuperacao, v_h), falhas = 0, bloqueado_ate = null,
    pin_hash = null, pin_falhas = 0, pin_bloqueado_ate = null where owner_id = v_uid;
  delete from auth.sessions where user_id = v_uid and id <> v_sid; -- todo mundo fora (celular perdido incluso)
  insert into acessos (session_id, owner_id, tipo, aprovado_em, aprovado_por)
  values (v_sid, v_uid, 'celular', now(), v_sid)
  on conflict (session_id) do update set tipo = 'celular', aprovado_em = now(), expira_em = null, codigo = null, codigo_expira = null;
end;
$$;

-- Desconectar um aparelho (o celular desconecta qualquer um; qualquer aparelho pode se desconectar).
create or replace function public.acesso_desconectar(p_sessao uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_sid uuid := acesso_sessao_atual();
begin
  if p_sessao is distinct from v_sid
     and not exists (select 1 from acessos where session_id = v_sid and owner_id = v_uid and tipo = 'celular' and aprovado_em is not null) then
    raise exception 'só o celular principal desconecta outros aparelhos';
  end if;
  if p_sessao <> v_sid and exists (select 1 from acessos where session_id = p_sessao and owner_id = v_uid and tipo = 'celular')
     and (select count(*) from acessos where owner_id = v_uid and tipo = 'celular' and aprovado_em is not null) = 1 then
    raise exception 'esse é o único celular principal';
  end if;
  delete from auth.sessions where id = p_sessao and user_id = v_uid;
end;
$$;

create or replace function public.acesso_configurar(p_pc_minutos integer)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if not exists (select 1 from acessos where session_id = acesso_sessao_atual() and owner_id = v_uid and tipo = 'celular' and aprovado_em is not null) then
    raise exception 'só o celular principal muda isso';
  end if;
  if p_pc_minutos not between 5 and 1440 then raise exception 'entre 5 minutos e 24 horas'; end if;
  insert into acesso_config (owner_id, pc_minutos) values (v_uid, p_pc_minutos)
  on conflict (owner_id) do update set pc_minutos = excluded.pc_minutos;
end;
$$;

-- Quantos códigos de recuperação ainda valem (para avisar quando estiver acabando).
create or replace function public.acesso_codigos_restantes()
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(cardinality(recuperacao), 0) from acesso_config where owner_id = auth.uid()
$$;

-- ── Senha rápida ──
create or replace function public.pin_conferir(p_pin text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_sid uuid := acesso_sessao_atual();
  cf acesso_config;
begin
  if v_uid is null or v_sid is null then raise exception 'sem sessão'; end if;
  select * into cf from acesso_config where owner_id = v_uid for update;
  if not found or cf.pin_hash is null then return jsonb_build_object('ok', true); end if;
  if cf.pin_bloqueado_ate > now() then
    return jsonb_build_object('ok', false, 'bloqueado_ate', cf.pin_bloqueado_ate);
  end if;
  if extensions.crypt(coalesce(p_pin, ''), cf.pin_hash) = cf.pin_hash then
    update acesso_config set pin_falhas = 0, pin_bloqueado_ate = null where owner_id = v_uid;
    insert into acessos (session_id, owner_id, tipo, desbloqueado_ate)
    values (v_sid, v_uid, 'pc', now() + make_interval(mins => cf.pin_minutos))
    on conflict (session_id) do update set desbloqueado_ate = excluded.desbloqueado_ate where acessos.owner_id = v_uid;
    return jsonb_build_object('ok', true);
  end if;
  -- errou: 5 seguidas = 5 min de espera; 10 = este aparelho é desconectado (volta para e-mail, senha e QR)
  update acesso_config set pin_falhas = pin_falhas + 1,
    pin_bloqueado_ate = case when (pin_falhas + 1) % 5 = 0 then now() + interval '5 minutes' end
  where owner_id = v_uid returning * into cf;
  if cf.pin_falhas >= 10 then
    update acesso_config set pin_falhas = 0 where owner_id = v_uid;
    delete from auth.sessions where id = v_sid and user_id = v_uid;
    return jsonb_build_object('ok', false, 'desconectado', true);
  end if;
  return jsonb_build_object('ok', false, 'restam', 5 - cf.pin_falhas % 5, 'bloqueado_ate', cf.pin_bloqueado_ate);
end;
$$;

-- Ao abrir o app: tranca este aparelho até digitar a senha rápida.
create or replace function public.pin_trancar()
returns void language sql security definer set search_path = public as $$
  update acessos set desbloqueado_ate = null where session_id = acesso_sessao_atual() and owner_id = auth.uid()
$$;

-- Enquanto está usando: estende o desbloqueio (parado mais que X minutos = pede de novo).
create or replace function public.pin_manter()
returns boolean language plpgsql security definer set search_path = public as $$
declare v_min integer;
begin
  select pin_minutos into v_min from acesso_config where owner_id = auth.uid() and pin_hash is not null;
  if v_min is null then return true; end if;
  update acessos set desbloqueado_ate = now() + make_interval(mins => v_min)
  where session_id = acesso_sessao_atual() and owner_id = auth.uid() and desbloqueado_ate > now();
  return found;
end;
$$;

-- Senha rápida: p_novo = nova senha (null = manter a atual); p_tirar = desligar. Mudar algo exige a atual.
create or replace function public.pin_definir(p_atual text, p_novo text, p_minutos integer, p_ao_abrir boolean, p_tirar boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  cf acesso_config;
  v_hash text;
begin
  if v_uid is null then raise exception 'sem sessão'; end if;
  select * into cf from acesso_config where owner_id = v_uid for update;
  if cf.pin_hash is not null and extensions.crypt(coalesce(p_atual, ''), cf.pin_hash) <> cf.pin_hash then
    raise exception 'senha rápida atual errada';
  end if;
  if p_novo is not null and p_novo !~ '^[0-9]{4,12}$' then raise exception 'a senha rápida tem que ter de 4 a 12 números'; end if;
  if p_novo is not null and p_novo ~ '^(.)\1+$' then raise exception 'senha fraca: não use o mesmo número repetido'; end if;
  if p_minutos not between 1 and 240 then raise exception 'tempo parado: de 1 a 240 minutos'; end if;
  v_hash := case when coalesce(p_tirar, false) then null
                 when p_novo is not null then extensions.crypt(p_novo, extensions.gen_salt('bf', 10))
                 else cf.pin_hash end;
  if v_hash is null and not coalesce(p_tirar, false) then raise exception 'digite a nova senha rápida'; end if;
  insert into acesso_config (owner_id, pin_hash, pin_minutos, pin_ao_abrir)
  values (v_uid, v_hash, p_minutos, coalesce(p_ao_abrir, true))
  on conflict (owner_id) do update set pin_hash = excluded.pin_hash, pin_minutos = excluded.pin_minutos,
    pin_ao_abrir = excluded.pin_ao_abrir, pin_falhas = 0, pin_bloqueado_ate = null;
  -- quem acabou de definir já está desbloqueado
  insert into acessos (session_id, owner_id, tipo, desbloqueado_ate)
  values (acesso_sessao_atual(), v_uid, 'pc', now() + make_interval(mins => p_minutos))
  on conflict (session_id) do update set desbloqueado_ate = excluded.desbloqueado_ate where acessos.owner_id = v_uid;
end;
$$;
revoke execute on function public.pin_conferir(text), public.pin_trancar(), public.pin_manter(), public.pin_definir(text, text, integer, boolean, boolean) from public, anon;
grant execute on function public.pin_conferir(text), public.pin_trancar(), public.pin_manter(), public.pin_definir(text, text, integer, boolean, boolean) to authenticated;

revoke execute on function public.acesso_sessao_atual(), public.acesso_situacao(), public.acesso_pedir(text, text),
  public.acesso_ver_pedido(text), public.acesso_aprovar(text, text), public.acesso_tornar_celular(), public.acesso_recuperar(text),
  public.acesso_desconectar(uuid), public.acesso_configurar(integer), public.acesso_codigos_restantes() from public, anon;
grant execute on function public.acesso_sessao_atual(), public.acesso_situacao(), public.acesso_pedir(text, text),
  public.acesso_ver_pedido(text), public.acesso_aprovar(text, text), public.acesso_tornar_celular(), public.acesso_recuperar(text),
  public.acesso_desconectar(uuid), public.acesso_configurar(integer), public.acesso_codigos_restantes() to authenticated;
grant select, insert, update on public.acessos to service_role;
grant select, insert, update, delete on public.acesso_config to service_role;
