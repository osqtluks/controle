-- Tomadas: aviso push na hora que a luz liga/desliga (conferindo na Tuya se obedeceu) e alerta quando a Tuya não responde.
-- Os horários moram na nuvem da Tuya; aqui fica um ESPELHO (atualizado pelo app e pelo disparador a cada 3 h),
-- que o agendador do banco usa para saber a hora de conferir.

alter table public.tuya_conexoes
  add column horarios_lidos_em timestamptz,   -- última tentativa de ler os horários na Tuya
  add column falha_em timestamptz,            -- a Tuya parou de responder (null = tudo certo)
  add column falha_msg text check (char_length(falha_msg) <= 300);

create table public.tomada_horarios (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tomada_id uuid not null references public.tomadas(id) on delete cascade,
  hora time not null,
  ligar boolean not null,
  -- 7 dígitos, domingo → sábado (igual à Tuya); "0000000" = uma vez só, na data
  dias text not null check (dias ~ '^[01]{7}$'),
  data date,
  unique (tomada_id, hora, ligar, dias)
);
create index tomada_horarios_owner_idx on public.tomada_horarios (owner_id);
alter table public.tomada_horarios enable row level security;
create policy dono on public.tomada_horarios for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
grant select, insert, delete on public.tomada_horarios to authenticated;
create trigger zz_checa_dono before insert or update on public.tomada_horarios
  for each row execute function privado.checa_dono_refs('tomada_id', 'tomadas');

-- Cada conferência feita (uma por tomada × dia × horário): obedeceu ou não.
create table public.tomada_conferencias (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  tomada_id uuid not null references public.tomadas(id) on delete cascade,
  dia date not null,
  hora time not null,
  ligar boolean not null,
  resultado text not null default 'pendente' check (resultado in ('pendente', 'ok', 'errado', 'falha')),
  detalhe text check (char_length(detalhe) <= 300),
  em timestamptz not null default now(),
  unique (tomada_id, dia, hora, ligar)
);
create index tomada_conferencias_idx on public.tomada_conferencias (owner_id, em desc);
alter table public.tomada_conferencias enable row level security;
create policy dono_le on public.tomada_conferencias for select to authenticated using (owner_id = (select auth.uid()));
grant select on public.tomada_conferencias to authenticated;

-- Preferência nova (liga/desliga do aviso das tomadas): só booleano, para nunca quebrar o agendador.
alter table public.preferencias drop constraint preferencias_avisos_validos;
alter table public.preferencias add constraint preferencias_avisos_validos check (
  jsonb_typeof(avisos) = 'object'
  and (not avisos ? 'resumo_ativo' or jsonb_typeof(avisos -> 'resumo_ativo') = 'boolean')
  and (not avisos ? 'entregas_ativo' or jsonb_typeof(avisos -> 'entregas_ativo') = 'boolean')
  and (not avisos ? 'lembretes_ativo' or jsonb_typeof(avisos -> 'lembretes_ativo') = 'boolean')
  and (not avisos ? 'tomadas_ativo' or jsonb_typeof(avisos -> 'tomadas_ativo') = 'boolean')
  and (not avisos ? 'resumo_hora' or (jsonb_typeof(avisos -> 'resumo_hora') = 'string'
       and (avisos ->> 'resumo_hora') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'))
  and (not avisos ? 'entregas_min' or (jsonb_typeof(avisos -> 'entregas_min') = 'number'
       and (avisos ->> 'entregas_min') ~ '^[0-9]{1,3}$' and (avisos ->> 'entregas_min')::int between 5 and 120))
);

-- Horários que já passaram há 2 min (tempo da tomada avisar a nuvem) e ainda não foram conferidos hoje.
-- Até 20 min depois: se o agendador ficou parado, não sai uma enxurrada de avisos velhos.
create or replace function privado.tomadas_devidas()
returns table (owner_id uuid, tomada_id uuid, hora time, ligar boolean)
language sql stable security definer set search_path = public as $$
  with agora as (
    select (now() at time zone 'America/Sao_Paulo') as ts, (now() at time zone 'America/Sao_Paulo')::date as dia
  )
  select h.owner_id, h.tomada_id, h.hora, h.ligar
  from tomada_horarios h, agora a
  where (substr(h.dias, extract(dow from a.dia)::int + 1, 1) = '1' or (h.dias = '0000000' and h.data = a.dia))
    and a.ts between a.dia + h.hora + interval '2 minutes' and a.dia + h.hora + interval '20 minutes'
    and not exists (select 1 from tomada_conferencias c
                    where c.tomada_id = h.tomada_id and c.dia = a.dia and c.hora = h.hora and c.ligar = h.ligar)
$$;
revoke execute on function privado.tomadas_devidas() from public, anon, authenticated;

-- Contas Tuya cujos horários não são lidos há 3 h (ou nunca): o disparador relê (pega mudança feita no app da Tuya).
create or replace function privado.tuya_para_reler()
returns setof uuid language sql stable security definer set search_path = public as $$
  select c.owner_id from tuya_conexoes c
  where coalesce(c.horarios_lidos_em, 'epoch'::timestamptz) < now() - interval '3 hours'
    and exists (select 1 from tomadas t where t.owner_id = c.owner_id)
$$;
revoke execute on function privado.tuya_para_reler() from public, anon, authenticated;

-- Chamado pelo disparador (Vercel) com o segredo do cron. Reserva o que vai conferir (não repete) e devolve,
-- por conta, as chaves da Tuya, as tomadas e para onde mandar o aviso.
create or replace function public.tomadas_tarefas(p_segredo text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_dia date := (now() at time zone 'America/Sao_Paulo')::date;
  v_out jsonb;
begin
  if p_segredo is null or p_segredo is distinct from (select valor from privado.segredos where nome = 'push_cron') then
    raise exception 'negado';
  end if;

  create temp table _conf on commit drop as
  with novas as (
    insert into tomada_conferencias (owner_id, tomada_id, dia, hora, ligar)
    select d.owner_id, d.tomada_id, v_dia, d.hora, d.ligar from privado.tomadas_devidas() d
    on conflict do nothing
    returning id, owner_id, tomada_id, hora, ligar
  ) select * from novas;

  create temp table _reler on commit drop as
  with r as (
    update tuya_conexoes set horarios_lidos_em = now()
    where owner_id in (select privado.tuya_para_reler())
    returning owner_id
  ) select * from r;

  select coalesce(jsonb_agg(jsonb_build_object(
    'owner_id', c.owner_id,
    'regiao', c.regiao, 'access_id', c.access_id, 'access_secret', c.access_secret,
    'reler', c.owner_id in (select owner_id from _reler),
    'tinha_falha', c.falha_em is not null,
    'tomadas', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'nome', t.nome, 'device_id', t.device_id, 'codigo', t.codigo)
                                          order by t.ordem, t.nome), '[]'::jsonb)
                from tomadas t where t.owner_id = c.owner_id),
    'conferir', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'tomada_id', x.tomada_id, 'hora', to_char(x.hora, 'HH24:MI'), 'ligar', x.ligar)), '[]'::jsonb)
                 from _conf x where x.owner_id = c.owner_id),
    'inscricoes', case when privado.pref_bool(c.owner_id, 'tomadas_ativo', true) then
                    (select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]'::jsonb)
                     from push_inscricoes s where s.owner_id = c.owner_id)
                  else '[]'::jsonb end
  )), '[]'::jsonb)
  into v_out
  from tuya_conexoes c
  where c.owner_id in (select owner_id from _conf union select owner_id from _reler);

  return jsonb_build_object(
    'vapid', jsonb_build_object(
      'publica', (select valor from privado.segredos where nome = 'vapid_publica'),
      'privada', (select valor from privado.segredos where nome = 'vapid_privada'),
      'assunto', 'mailto:controle@example.invalid'),
    'contas', v_out);
end;
$$;

-- Volta do disparador: resultado das conferências, horários relidos, estado das saídas e se a Tuya respondeu.
create or replace function public.tomadas_registrar(p_segredo text, p_owner uuid, p_dados jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare x jsonb;
begin
  if p_segredo is null or p_segredo is distinct from (select valor from privado.segredos where nome = 'push_cron') then
    raise exception 'negado';
  end if;

  for x in select * from jsonb_array_elements(coalesce(p_dados -> 'conferencias', '[]'::jsonb)) loop
    update tomada_conferencias set resultado = x ->> 'resultado', detalhe = left(x ->> 'detalhe', 300), em = now()
    where id = (x ->> 'id')::uuid and owner_id = p_owner and resultado = 'pendente';
  end loop;

  for x in select * from jsonb_array_elements(coalesce(p_dados -> 'estados', '[]'::jsonb)) loop
    update tomadas set ligada = (x ->> 'ligada')::boolean, lida_em = now()
    where id = (x ->> 'tomada_id')::uuid and owner_id = p_owner;
  end loop;

  if jsonb_typeof(p_dados -> 'horarios') = 'array' then
    perform privado.gravar_horarios(p_owner, p_dados -> 'horarios');
  end if;

  if p_dados ? 'falha' then
    update tuya_conexoes set
      falha_em = case when p_dados ->> 'falha' is null then null else coalesce(falha_em, now()) end,
      falha_msg = left(p_dados ->> 'falha', 300)
    where owner_id = p_owner;
  end if;
end;
$$;

-- Troca o espelho dos horários de uma conta (só tomadas dela).
create or replace function privado.gravar_horarios(p_owner uuid, p_horarios jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from tomada_horarios where owner_id = p_owner;
  insert into tomada_horarios (owner_id, tomada_id, hora, ligar, dias, data)
  select distinct p_owner, t.id, (h ->> 'hora')::time, (h ->> 'ligar')::boolean, h ->> 'dias', nullif(h ->> 'data', '')::date
  from jsonb_array_elements(p_horarios) h
  join tomadas t on t.id = (h ->> 'tomada_id')::uuid and t.owner_id = p_owner
  where (h ->> 'hora') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' and (h ->> 'dias') ~ '^[01]{7}$'
  on conflict do nothing;
  update tuya_conexoes set horarios_lidos_em = now() where owner_id = p_owner;
end;
$$;
revoke execute on function privado.gravar_horarios(uuid, jsonb) from public, anon, authenticated;

-- O app (usuário logado) atualiza o espelho sempre que lê ou muda os horários.
create or replace function public.tomadas_espelhar(p_horarios jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sem sessão'; end if;
  perform privado.gravar_horarios(auth.uid(), p_horarios);
  update tuya_conexoes set falha_em = null, falha_msg = null where owner_id = auth.uid();
end;
$$;

revoke execute on function public.tomadas_tarefas(text), public.tomadas_registrar(text, uuid, jsonb), public.tomadas_espelhar(jsonb) from public, anon, authenticated;
grant execute on function public.tomadas_tarefas(text), public.tomadas_registrar(text, uuid, jsonb) to anon, authenticated;
grant execute on function public.tomadas_espelhar(jsonb) to authenticated;

-- O agendador também chama o disparador quando há tomada para conferir ou horários para reler.
create or replace function privado.tem_push_pendente()
returns boolean language sql security definer set search_path = public as $$
  select exists (select 1 from public.entregas e join public.vendas v on v.id = e.venda_id
                 where e.status = 'pendente' and e.proximo_aviso <= now() and v.cancelada_em is null)
      or exists (select 1 from public.lembretes where concluido_em is null and proximo_aviso <= now())
      or exists (select 1 from public.push_inscricoes s left join public.preferencias pr on pr.owner_id = s.owner_id
                 where coalesce((pr.avisos ->> 'resumo_ativo')::boolean, true)
                   and (now() at time zone 'America/Sao_Paulo')::time >= coalesce((pr.avisos ->> 'resumo_hora')::time, time '20:00')
                   and coalesce(pr.ultimo_resumo, date '1900-01-01') < (now() at time zone 'America/Sao_Paulo')::date)
      or exists (select 1 from privado.tomadas_devidas())
      or exists (select 1 from privado.tuya_para_reler());
$$;
revoke execute on function privado.tem_push_pendente() from public, anon, authenticated;
