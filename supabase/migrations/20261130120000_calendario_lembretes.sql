-- Calendário e lembretes: lembretes pessoais (com repetição, aviso antes, pessoa ligada),
-- histórico de conclusões, resumo do fim do dia ("fulano já te pagou?") e avisos push.
-- Só ACRESCENTA: a versão publicada continua funcionando durante o deploy.

create table public.lembretes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  titulo text not null check (char_length(trim(titulo)) between 1 and 120),
  detalhes text check (detalhes is null or char_length(detalhes) <= 1000),
  -- data_base = primeira data (as repetições contam a partir dela, sem "escorregar" o dia)
  data_base date not null,
  data date not null,
  hora time,
  repetir text not null default 'nao' check (repetir in ('nao', 'diario', 'semanal', 'mensal', 'anual')),
  avisar_antes_min integer not null default 0 check (avisar_antes_min between 0 and 10080),
  pessoa_id uuid references public.pessoas(id) on delete set null,
  concluido_em timestamptz,
  proximo_aviso timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lembretes_owner_data_idx on public.lembretes (owner_id, data);
create index lembretes_aviso_idx on public.lembretes (proximo_aviso) where concluido_em is null;
alter table public.lembretes enable row level security;
create policy dono on public.lembretes for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
grant select, insert, update, delete on public.lembretes to authenticated;

-- Quando avisar: data + hora (sem hora = 8h) no horário de Brasília, menos a antecedência.
create or replace function public.fn_lembrete_aviso()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.concluido_em is not null then
    new.proximo_aviso := null;
  elsif tg_op = 'INSERT' or new.data is distinct from old.data or new.hora is distinct from old.hora
        or new.avisar_antes_min is distinct from old.avisar_antes_min or old.concluido_em is not null then
    new.proximo_aviso := ((new.data + coalesce(new.hora, time '08:00'))::timestamp at time zone 'America/Sao_Paulo')
                         - make_interval(mins => new.avisar_antes_min);
    -- Lembrete de dias atrás não dispara aviso agora.
    if new.proximo_aviso < now() - interval '1 day' then new.proximo_aviso := null; end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke execute on function public.fn_lembrete_aviso() from public, anon, authenticated;
create trigger lembretes_aviso before insert or update on public.lembretes
  for each row execute function public.fn_lembrete_aviso();

create table public.lembrete_conclusoes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lembrete_id uuid not null references public.lembretes(id) on delete cascade,
  data date not null,
  em timestamptz not null default now()
);
create index lembrete_conclusoes_idx on public.lembrete_conclusoes (lembrete_id, em desc);
alter table public.lembrete_conclusoes enable row level security;
create policy dono on public.lembrete_conclusoes for select to authenticated using (owner_id = (select auth.uid()));
grant select on public.lembrete_conclusoes to authenticated;

-- Concluir: registra a conclusão; se repete, vai para a próxima data (calculada pelo app, @ct/core).
create or replace function public.concluir_lembrete(p_id uuid, p_proxima date)
returns void language plpgsql security definer set search_path = public as $$
declare l lembretes;
begin
  select * into l from lembretes where id = p_id and owner_id = auth.uid() for update;
  if not found then raise exception 'lembrete não encontrado'; end if;
  if l.concluido_em is not null then raise exception 'lembrete já concluído'; end if;
  insert into lembrete_conclusoes (owner_id, lembrete_id, data) values (l.owner_id, p_id, l.data);
  if l.repetir = 'nao' or p_proxima is null then
    update lembretes set concluido_em = now() where id = p_id;
  else
    if p_proxima <= l.data then raise exception 'próxima data inválida'; end if;
    update lembretes set data = p_proxima where id = p_id;
  end if;
end;
$$;

-- Desfazer a última conclusão.
create or replace function public.reabrir_lembrete(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare c lembrete_conclusoes;
begin
  select * into c from lembrete_conclusoes where lembrete_id = p_id and owner_id = auth.uid() order by em desc limit 1;
  if not found then raise exception 'nada para desfazer'; end if;
  update lembretes set data = c.data, concluido_em = null where id = p_id;
  delete from lembrete_conclusoes where id = c.id;
end;
$$;
revoke execute on function public.concluir_lembrete(uuid, date), public.reabrir_lembrete(uuid) from public, anon;
grant execute on function public.concluir_lembrete(uuid, date), public.reabrir_lembrete(uuid) to authenticated;

-- ───────── preferências de avisos (resumo do fim do dia) ─────────
-- avisos = { resumo_ativo: bool, resumo_hora: "20:00" }
alter table public.preferencias
  add column avisos jsonb not null default '{}'::jsonb,
  add column ultimo_resumo date;

-- ───────── disparador de push: entregas + lembretes + resumo ─────────
create or replace function public.push_pendentes(p_segredo text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_envios jsonb := '[]'::jsonb;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_hora time := (now() at time zone 'America/Sao_Paulo')::time;
  o record;
  v_linhas text;
  v_qtd integer;
  v_entregas integer;
  v_amanha integer;
  v_corpo text;
  v_titulo text;
begin
  if p_segredo is null or p_segredo is distinct from (select valor from privado.segredos where nome = 'push_cron') then
    raise exception 'negado';
  end if;

  -- Entregas/retiradas pendentes (de 10 em 10 min)
  with vencidas as (
    update entregas e set proximo_aviso = now() + interval '10 minutes', avisos = e.avisos + 1
    from vendas v
    where v.id = e.venda_id and e.status = 'pendente' and e.proximo_aviso <= now() and v.cancelada_em is null
    returning e.id, e.owner_id, e.modo, e.created_at, v.numero, v.cliente_id, e.entregador_id
  )
  select v_envios || coalesce(jsonb_agg(jsonb_build_object(
    'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth,
    'titulo', case when x.modo = 'retirada' then '🔔 Retirada pendente · Venda #' || x.numero
                   else '🛵 Entrega pendente · Venda #' || x.numero end,
    'corpo', case when x.modo = 'retirada'
                  then coalesce(c.nome, 'O cliente') || ' já retirou? Esperando há ' || floor(extract(epoch from now() - x.created_at) / 60) || ' min.'
                  else 'Entrega para ' || coalesce(c.nome, 'o cliente') || coalesce(' com ' || en.nome, '') || ' já foi feita? Há '
                       || floor(extract(epoch from now() - x.created_at) / 60) || ' min.' end,
    'url', '/entregas?pendente=' || x.id,
    'tag', 'entrega-' || x.id)), '[]'::jsonb)
  into v_envios
  from vencidas x
  join push_inscricoes s on s.owner_id = x.owner_id
  left join pessoas c on c.id = x.cliente_id
  left join pessoas en on en.id = x.entregador_id;

  -- Lembretes na hora (uma vez; "adiar" agenda de novo)
  with vencidos as (
    update lembretes l set proximo_aviso = null
    where l.concluido_em is null and l.proximo_aviso <= now()
    returning l.id, l.owner_id, l.titulo, l.detalhes, l.data, l.hora, l.pessoa_id
  )
  select v_envios || coalesce(jsonb_agg(jsonb_build_object(
    'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth,
    'titulo', '⏰ ' || x.titulo,
    'corpo', concat_ws(' · ',
               case when x.hora is not null then to_char(x.hora, 'HH24:MI') end,
               p.nome,
               nullif(left(x.detalhes, 140), '')),
    'url', '/calendario?dia=' || x.data,
    'tag', 'lembrete-' || x.id)), '[]'::jsonb)
  into v_envios
  from vencidos x
  join push_inscricoes s on s.owner_id = x.owner_id
  left join pessoas p on p.id = x.pessoa_id;

  -- Resumo do fim do dia (uma vez por dia, na hora escolhida)
  for o in
    select distinct s.owner_id, pr.avisos, pr.ultimo_resumo
    from push_inscricoes s left join preferencias pr on pr.owner_id = s.owner_id
    where coalesce((pr.avisos ->> 'resumo_ativo')::boolean, true)
      and v_hora >= coalesce((pr.avisos ->> 'resumo_hora')::time, time '20:00')
      and coalesce(pr.ultimo_resumo, date '1900-01-01') < v_hoje
  loop
    select string_agg(t, E'\n'), count(*) into v_linhas, v_qtd from (
      select coalesce(p.nome, cs.descricao) || ': ' || 'R$ ' || replace(to_char(cs.restante_cents / 100.0, 'FM999999990.00'), '.', ',')
             || case when cs.proximo_vencimento = v_hoje then ' (vence hoje)'
                     else ' (' || (v_hoje - cs.proximo_vencimento) || ' dia(s) atrasado)' end as t
      from contas_saldo cs left join pessoas p on p.id = cs.pessoa_id
      where cs.owner_id = o.owner_id and cs.tipo = 'receber' and cs.cancelada_em is null
        and cs.restante_cents > 0 and cs.proximo_vencimento <= v_hoje
      order by cs.proximo_vencimento limit 5
    ) q;
    select count(*) into v_entregas from entregas e join vendas v on v.id = e.venda_id
      where e.owner_id = o.owner_id and e.status = 'pendente' and v.cancelada_em is null;
    select count(*) into v_amanha from lembretes
      where owner_id = o.owner_id and concluido_em is null and data = v_hoje + 1;

    v_titulo := case when v_qtd > 0 then '🌙 Fim do dia: já te pagaram?' else '🌙 Resumo do dia' end;
    v_corpo := concat_ws(E'\n',
      case when v_qtd > 0 then v_linhas end,
      case when v_entregas > 0 then v_entregas || ' entrega(s)/retirada(s) sem confirmar' end,
      case when v_amanha > 0 then v_amanha || ' lembrete(s) para amanhã' end);

    insert into preferencias (owner_id, ultimo_resumo) values (o.owner_id, v_hoje)
    on conflict (owner_id) do update set ultimo_resumo = v_hoje;

    if coalesce(v_corpo, '') <> '' then
      select v_envios || coalesce(jsonb_agg(jsonb_build_object(
        'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth,
        'titulo', v_titulo, 'corpo', v_corpo, 'url', case when v_qtd > 0 then '/contas' else '/calendario' end,
        'tag', 'resumo-' || v_hoje)), '[]'::jsonb)
      into v_envios from push_inscricoes s where s.owner_id = o.owner_id;
    end if;
  end loop;

  return jsonb_build_object(
    'vapid', jsonb_build_object(
      'publica', (select valor from privado.segredos where nome = 'vapid_publica'),
      'privada', (select valor from privado.segredos where nome = 'vapid_privada'),
      'assunto', 'mailto:controle@example.invalid'),
    'envios', v_envios);
end;
$$;

-- Tem alguma coisa para avisar agora? (o agendador só chama o disparador quando sim)
create or replace function privado.tem_push_pendente()
returns boolean language sql security definer set search_path = public as $$
  select exists (select 1 from public.entregas e join public.vendas v on v.id = e.venda_id
                 where e.status = 'pendente' and e.proximo_aviso <= now() and v.cancelada_em is null)
      or exists (select 1 from public.lembretes where concluido_em is null and proximo_aviso <= now())
      or exists (select 1 from public.push_inscricoes s left join public.preferencias pr on pr.owner_id = s.owner_id
                 where coalesce((pr.avisos ->> 'resumo_ativo')::boolean, true)
                   and (now() at time zone 'America/Sao_Paulo')::time >= coalesce((pr.avisos ->> 'resumo_hora')::time, time '20:00')
                   and coalesce(pr.ultimo_resumo, date '1900-01-01') < (now() at time zone 'America/Sao_Paulo')::date);
$$;
revoke execute on function privado.tem_push_pendente() from public, anon, authenticated;

select cron.unschedule('avisos-entregas');
select cron.schedule('avisos', '* * * * *', $cron$
  select net.http_post(
    url := 'https://controle-phi-three.vercel.app/api/push/disparar',
    headers := jsonb_build_object('content-type', 'application/json',
                                  'x-segredo', (select valor from privado.segredos where nome = 'push_cron')),
    body := '{}'::jsonb)
  where privado.tem_push_pendente() and exists (select 1 from privado.segredos where nome = 'push_cron')
$cron$);
