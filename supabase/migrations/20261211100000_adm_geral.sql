-- ADM geral: o celular da conta principal libera, vê e desconecta aparelhos de TODAS as sessões de teste dela.
-- Antes cada sessão era uma conta separada também na trava: um PC dentro de uma sessão de teste mostrava um QR
-- "de outra conta" e o celular (na conta principal) não conseguia liberar.
-- Também dá para liberar um pedido pela lista (sem ler o QR), direto na tela Segurança do celular.

-- Contas que este usuário administra: ele mesmo + as sessões de teste dele (uma sessão de teste não administra nada além de si).
create or replace function guarda.familia(p_uid uuid)
returns setof uuid language sql stable security definer set search_path = public as $$
  select p_uid
  union
  select usuario_id from sessoes where dono_id = p_uid
$$;
revoke execute on function guarda.familia(uuid) from public;
grant execute on function guarda.familia(uuid) to authenticated;

-- O aparelho desta requisição é o celular de confiança da conta?
create or replace function guarda.sou_celular()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from acessos where session_id = acesso_sessao_atual() and owner_id = auth.uid() and tipo = 'celular' and aprovado_em is not null)
$$;
revoke execute on function guarda.sou_celular() from public;
grant execute on function guarda.sou_celular() to authenticated;

-- Nome da conta para mostrar no pedido (null = a principal).
create or replace function guarda.nome_conta(p_owner uuid)
returns text language sql stable security definer set search_path = public as $$
  select nome from sessoes where usuario_id = p_owner
$$;
revoke execute on function guarda.nome_conta(uuid) from public;
grant execute on function guarda.nome_conta(uuid) to authenticated;

create or replace function public.acesso_ver_pedido(p_codigo text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare a acessos;
begin
  select * into a from acessos
  where codigo = p_codigo and codigo_expira > now() and owner_id in (select guarda.familia(auth.uid()));
  if not found then raise exception 'QR vencido ou de outra conta: gere um novo no outro aparelho'; end if;
  return jsonb_build_object('aparelho', a.aparelho, 'ip', a.ip, 'pedido_em', a.pedido_em, 'conta', guarda.nome_conta(a.owner_id),
    'pc_minutos', coalesce((select pc_minutos from acesso_config where owner_id = auth.uid()), 60));
end;
$$;

-- Libera um aparelho da família (mesma regra para QR e para a lista).
create or replace function privado.liberar_acesso(p_sessao uuid, p_tipo text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  cf acesso_config;
begin
  if p_tipo not in ('pc', 'celular') then raise exception 'tipo inválido'; end if;
  if not guarda.sou_celular() then raise exception 'só o celular principal libera outros aparelhos'; end if;
  select * into cf from acesso_config where owner_id = v_uid;
  update acessos set tipo = p_tipo, aprovado_em = now(), aprovado_por = acesso_sessao_atual(), codigo = null, codigo_expira = null,
    expira_em = case when p_tipo = 'pc' then now() + make_interval(mins => coalesce(cf.pc_minutos, 60)) end,
    -- quem liberou já passou pela senha rápida no celular: o aparelho liberado entra direto
    desbloqueado_ate = now() + make_interval(mins => coalesce(cf.pin_minutos, 5))
  where session_id = p_sessao and owner_id in (select guarda.familia(v_uid));
  if not found then raise exception 'esse pedido não é de nenhuma das suas contas'; end if;
end;
$$;
revoke execute on function privado.liberar_acesso(uuid, text) from public;

create or replace function public.acesso_aprovar(p_codigo text, p_tipo text)
returns void language plpgsql security definer set search_path = public as $$
declare v_sid uuid;
begin
  if not guarda.sou_celular() then raise exception 'só o celular principal libera outros aparelhos'; end if;
  select session_id into v_sid from acessos
  where codigo = p_codigo and codigo_expira > now() and owner_id in (select guarda.familia(auth.uid())) for update;
  if not found then raise exception 'QR vencido ou de outra conta: gere um novo no outro aparelho'; end if;
  perform privado.liberar_acesso(v_sid, p_tipo);
end;
$$;

-- Liberar pela lista (sem QR): só pedidos feitos nos últimos 10 minutos, ainda esperando.
create or replace function public.acesso_liberar(p_sessao uuid, p_tipo text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not guarda.sou_celular() then raise exception 'só o celular principal libera outros aparelhos'; end if;
  if not exists (select 1 from acessos where session_id = p_sessao and owner_id in (select guarda.familia(auth.uid()))
                 and pedido_em > now() - interval '10 minutes' and (aprovado_em is null or expira_em <= now())) then
    raise exception 'esse pedido venceu: abra o sistema de novo no outro aparelho';
  end if;
  perform privado.liberar_acesso(p_sessao, p_tipo);
end;
$$;

-- Aparelhos de todas as contas (principal + sessões): liberados e pedidos dos últimos 10 minutos.
create or replace function public.acesso_painel()
returns table (session_id uuid, conta text, tipo text, aparelho text, ip text, pedido_em timestamptz,
               aprovado_em timestamptz, expira_em timestamptz, created_at timestamptz, pedindo boolean)
language sql stable security definer set search_path = public as $$
  select a.session_id, guarda.nome_conta(a.owner_id), a.tipo, a.aparelho, a.ip, a.pedido_em, a.aprovado_em, a.expira_em, a.created_at,
         a.pedido_em > now() - interval '10 minutes' and (a.aprovado_em is null or a.expira_em <= now())
  from acessos a
  where a.owner_id in (select guarda.familia(auth.uid()))
    and (a.aprovado_em is not null or a.pedido_em > now() - interval '10 minutes')
  order by a.created_at desc
$$;

-- Desconectar: o celular principal derruba qualquer aparelho da família; qualquer aparelho pode se desconectar.
create or replace function public.acesso_desconectar(p_sessao uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_sid uuid := acesso_sessao_atual();
begin
  if p_sessao is distinct from v_sid and not guarda.sou_celular() then
    raise exception 'só o celular principal desconecta outros aparelhos';
  end if;
  if p_sessao <> v_sid and exists (select 1 from acessos where session_id = p_sessao and owner_id = v_uid and tipo = 'celular')
     and (select count(*) from acessos where owner_id = v_uid and tipo = 'celular' and aprovado_em is not null) = 1 then
    raise exception 'esse é o único celular principal';
  end if;
  delete from auth.sessions where id = p_sessao and user_id in (select guarda.familia(v_uid));
end;
$$;

revoke execute on function public.acesso_liberar(uuid, text), public.acesso_painel() from public, anon;
grant execute on function public.acesso_liberar(uuid, text), public.acesso_painel() to authenticated;
