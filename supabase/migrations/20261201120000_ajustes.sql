-- Ajustes: uso de armazenamento e preferências de avisos (entregas: liga/desliga e intervalo; lembretes: liga/desliga).

-- Leitura das preferências de avisos (sem expor nada: schema privado, sem grant).
create or replace function privado.pref_bool(p_owner uuid, p_chave text, p_padrao boolean)
returns boolean language sql stable security definer set search_path = public as $f$
  select coalesce((select (avisos ->> p_chave)::boolean from preferencias where owner_id = p_owner), p_padrao)
$f$;
create or replace function privado.pref_int(p_owner uuid, p_chave text, p_padrao integer)
returns integer language sql stable security definer set search_path = public as $f$
  select least(greatest(coalesce((select (avisos ->> p_chave)::integer from preferencias where owner_id = p_owner), p_padrao), 5), 120)
$f$;
revoke execute on function privado.pref_bool(uuid, text, boolean), privado.pref_int(uuid, text, integer) from public, anon, authenticated;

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
    update entregas e set proximo_aviso = now() + make_interval(mins => privado.pref_int(e.owner_id, 'entregas_min', 10)), avisos = e.avisos + 1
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
  -- desligado nos Ajustes: o aviso é consumido, mas não enviado
  and privado.pref_bool(x.owner_id, 'entregas_ativo', true)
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
  and privado.pref_bool(x.owner_id, 'lembretes_ativo', true)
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

-- Quanto o usuário ocupa: arquivos dele (por pasta) e linhas dele; o banco é o tamanho do projeto todo.
create function public.uso_armazenamento()
returns jsonb language plpgsql stable security definer set search_path = public as $f$
declare
  v_uid uuid := auth.uid();
  v_linhas jsonb := '{}'::jsonb;
  t text;
  n bigint;
begin
  if v_uid is null then raise exception 'sem sessão'; end if;
  foreach t in array array['vendas','venda_itens','produtos','lotes','movimentos_estoque','pessoas','contas','pagamentos',
    'entregas','lembretes','fin_lancamentos','cult_registros','cult_plantas','historico','exclusoes'] loop
    execute format('select count(*) from public.%I where owner_id = $1', t) into n using v_uid;
    v_linhas := v_linhas || jsonb_build_object(t, n);
  end loop;
  return jsonb_build_object(
    'banco_bytes', pg_database_size(current_database()),
    'arquivos', coalesce((
      select jsonb_agg(jsonb_build_object('bucket', bucket_id, 'bytes', bytes, 'qtd', qtd) order by bucket_id)
      from (
        select bucket_id, sum(coalesce((metadata ->> 'size')::bigint, 0)) as bytes, count(*) as qtd
        from storage.objects
        where (storage.foldername(name))[1] = v_uid::text
        group by bucket_id
      ) a), '[]'::jsonb),
    'linhas', v_linhas
  );
end;
$f$;
revoke execute on function public.uso_armazenamento() from public, anon;
grant execute on function public.uso_armazenamento() to authenticated;
