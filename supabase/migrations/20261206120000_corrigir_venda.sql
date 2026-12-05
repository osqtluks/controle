-- Corrigir venda: trocar itens/quantidades/descontos/pagamento de uma venda já registrada.
-- Venda não se edita por dentro (o estoque e o custo saíram dos lotes); a correção SUBSTITUI:
-- a antiga é cancelada (as gramas voltam), a nova entra com a mesma data e os pagamentos já
-- feitos no fiado passam para a conta nova. Tudo numa transação, com Desfazer.
-- Também: editar data e observações da venda (com histórico) e data do negócio nas contas de venda.

alter table public.vendas add column corrige_venda_id uuid references public.vendas(id) on delete set null;
alter table public.vendas add column correcao jsonb;
create index vendas_corrige_idx on public.vendas (corrige_venda_id) where corrige_venda_id is not null;

-- Conta nascida de venda com data passada: a dívida começa no dia da venda.
create or replace function public.fn_conta_data_da_venda()
returns trigger language plpgsql set search_path = public as $$
declare v_dia date;
begin
  if new.venda_id is not null and new.data_negocio is null then
    select (data at time zone 'America/Sao_Paulo')::date into v_dia from vendas where id = new.venda_id;
    if v_dia is not null and v_dia < (now() at time zone 'America/Sao_Paulo')::date then
      new.data_negocio := v_dia;
    end if;
  end if;
  return new;
end;
$$;
create trigger contas_data_da_venda before insert on public.contas
  for each row execute function public.fn_conta_data_da_venda();

create or replace function public.substituir_venda(p_antiga uuid, p jsonb, p_chave uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := (select auth.uid());
  va vendas;
  vn vendas;
  v_nova uuid;
  v_ex uuid;
  v_conta uuid;
  pg record;
  v_soma bigint := 0;
  v_antigos jsonb := '[]'::jsonb;
  v_novos jsonb := '[]'::jsonb;
  v_pag uuid;
  v_pags jsonb := '[]'::jsonb;
begin
  if v_uid is null then raise exception 'sem sessão'; end if;
  select * into va from vendas where id = p_antiga and owner_id = v_uid for update;
  if not found then raise exception 'venda não encontrada'; end if;
  -- reenvio do mesmo formulário: devolve a correção já feita
  select id into v_nova from vendas where owner_id = v_uid and chave_envio = p_chave;
  if found then return v_nova; end if;
  if va.cancelada_em is not null then raise exception 'essa venda está cancelada; reative antes de corrigir'; end if;
  if va.tipo = 'pagamento_entrega' then
    raise exception 'pagamento ao entregador não se corrige por aqui: cancele e registre de novo';
  end if;

  -- 1) pagamentos já feitos nas contas da venda antiga (para passar para a nova)
  for pg in
    select pa.* from pagamentos pa join contas c on c.id = pa.conta_id
    where c.venda_id = p_antiga and pa.estornado_em is null
    order by pa.data, pa.created_at
  loop
    v_soma := v_soma + pg.valor_cents;
    v_pags := v_pags || jsonb_build_object('id', pg.id, 'valor', pg.valor_cents, 'data', pg.data, 'forma', pg.forma, 'obs', pg.observacao);
    perform estornar_pagamento(pg.id);
    v_antigos := v_antigos || to_jsonb(pg.id);
  end loop;

  -- 2) cancela a antiga (estoque volta) e registra a nova na mesma data
  v_ex := cancelar_venda(p_antiga);
  if nullif(p ->> 'data', '') is null then
    p := jsonb_set(p, '{data}', to_jsonb(va.data));
  end if;
  if (p ->> 'data')::timestamptz > now() + interval '1 minute' then raise exception 'a data da venda não pode ser no futuro'; end if;
  v_nova := registrar_venda_unica(p, p_chave);
  select * into vn from vendas where id = v_nova;

  -- 3) pagamentos antigos passam para a conta nova
  if v_soma > 0 and vn.pagamento = 'fiado' then
    select id into v_conta from contas where venda_id = v_nova and cancelada_em is null limit 1;
    if v_conta is null then raise exception 'a venda nova não gerou conta para receber os pagamentos'; end if;
    if v_soma > vn.total_cents + coalesce(vn.frete_cents, 0) then
      raise exception 'já foram pagos R$ % nessa venda, mais do que o novo total; ajuste os itens ou marque como paga',
        replace(to_char(v_soma / 100.0, 'FM999999990.00'), '.', ',');
    end if;
    for pg in select * from jsonb_array_elements(v_pags) x loop
      v_pag := registrar_pagamento(v_conta, (pg.x ->> 'valor')::bigint, (pg.x ->> 'data')::date, pg.x ->> 'forma',
                                   coalesce(pg.x ->> 'obs', 'veio da venda #' || va.numero));
      v_novos := v_novos || to_jsonb(v_pag);
    end loop;
  end if;

  update vendas set corrige_venda_id = p_antiga,
    correcao = jsonb_build_object('antiga', p_antiga, 'exclusao', v_ex, 'pagamentos_antigos', v_antigos, 'pagamentos_novos', v_novos)
  where id = v_nova;
  insert into historico (owner_id, tabela, registro_id, acao, antes, depois)
  values (v_uid, 'vendas', p_antiga, 'alterou', jsonb_build_object('corrigida_por', null), jsonb_build_object('corrigida_por', vn.numero));
  return v_nova;
end;
$$;
revoke execute on function public.substituir_venda(uuid, jsonb, uuid) from public, anon;
grant execute on function public.substituir_venda(uuid, jsonb, uuid) to authenticated;

-- Desfaz a correção: cancela a nova (estornando o que foi pago nela), volta a antiga e os pagamentos dela.
create or replace function public.desfazer_correcao_venda(p_nova uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := (select auth.uid());
  vn vendas;
  pg record;
  x jsonb;
  v_ex uuid;
begin
  select * into vn from vendas where id = p_nova and owner_id = v_uid for update;
  if not found or vn.corrige_venda_id is null or vn.correcao is null then raise exception 'essa venda não é uma correção'; end if;
  if vn.cancelada_em is not null then raise exception 'a correção já foi desfeita ou cancelada'; end if;

  for pg in
    select pa.id from pagamentos pa join contas c on c.id = pa.conta_id
    where c.venda_id = p_nova and pa.estornado_em is null
  loop
    perform estornar_pagamento(pg.id);
  end loop;
  v_ex := cancelar_venda(p_nova);
  update exclusoes set restaurado_em = now() where id = v_ex; -- não fica pendurada no Histórico de exclusões

  perform restaurar_exclusao((vn.correcao ->> 'exclusao')::uuid);
  for x in select * from jsonb_array_elements(coalesce(vn.correcao -> 'pagamentos_antigos', '[]'::jsonb)) loop
    perform reativar_pagamento((x #>> '{}')::uuid);
  end loop;
  return vn.corrige_venda_id;
end;
$$;
revoke execute on function public.desfazer_correcao_venda(uuid) from public, anon;
grant execute on function public.desfazer_correcao_venda(uuid) to authenticated;

-- Reativar venda: nunca deixar a antiga e a correção valendo ao mesmo tempo.
create or replace function public.restaurar_venda_cancelada(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare vv vendas;
begin
  if exists (select 1 from vendas where corrige_venda_id = p_id and cancelada_em is null) then
    raise exception 'essa venda foi corrigida por outra (#%); desfaça a correção ou cancele a nova primeiro',
      (select numero from vendas where corrige_venda_id = p_id and cancelada_em is null limit 1);
  end if;
  if exists (select 1 from vendas a join vendas b on b.id = a.corrige_venda_id
             where a.id = p_id and b.cancelada_em is null) then
    raise exception 'essa venda é a correção de outra que está valendo; cancele a outra primeiro';
  end if;
  perform restaurar_venda_cancelada_base(p_id);
  update contas set cancelada_em = null where venda_id = p_id and cancelada_em is not null;
  insert into conta_eventos (owner_id, conta_id, tipo, dados)
  select owner_id, id, 'reativada', '{"motivo":"venda reativada"}'::jsonb from contas where venda_id = p_id;
  select * into vv from vendas where id = p_id;
  if vv.tipo = 'pagamento_entrega' then
    perform pagar_entregador(vv.cliente_id, vv.total_cents, current_date, 'produto', p_id, 'pago em produto (venda #' || vv.numero || ', reativada)');
  end if;
end;
$$;

-- Editar data e observações da venda (fica no histórico). A data move também o início da dívida.
create or replace function public.editar_venda(p_venda uuid, p_data date, p_obs text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := (select auth.uid());
  vv vendas;
  v_nova timestamptz;
  v_obs text := nullif(trim(coalesce(p_obs, '')), '');
begin
  select * into vv from vendas where id = p_venda and owner_id = v_uid for update;
  if not found then raise exception 'venda não encontrada'; end if;
  v_nova := vv.data;
  if p_data is not null and p_data <> (vv.data at time zone 'America/Sao_Paulo')::date then
    if p_data > (now() at time zone 'America/Sao_Paulo')::date then raise exception 'a data da venda não pode ser no futuro'; end if;
    v_nova := ((p_data::text || ' ' || to_char(vv.data at time zone 'America/Sao_Paulo', 'HH24:MI:SS'))::timestamp)
              at time zone 'America/Sao_Paulo';
  end if;
  if v_nova = vv.data and v_obs is not distinct from vv.observacoes then return; end if;
  if length(v_obs) > 2000 then raise exception 'observação longa demais'; end if;

  update vendas set data = v_nova, observacoes = v_obs where id = p_venda;
  insert into historico (owner_id, tabela, registro_id, acao, antes, depois)
  values (v_uid, 'vendas', p_venda, 'alterou',
          jsonb_strip_nulls(jsonb_build_object('data', case when v_nova <> vv.data then vv.data end,
                                               'observacoes', case when v_obs is distinct from vv.observacoes then coalesce(vv.observacoes, '') end)),
          jsonb_strip_nulls(jsonb_build_object('data', case when v_nova <> vv.data then v_nova end,
                                               'observacoes', case when v_obs is distinct from vv.observacoes then coalesce(v_obs, '') end)));
  if v_nova <> vv.data then
    update contas set data_negocio = (v_nova at time zone 'America/Sao_Paulo')::date where venda_id = p_venda;
  end if;
end;
$$;
revoke execute on function public.editar_venda(uuid, date, text) from public, anon;
grant execute on function public.editar_venda(uuid, date, text) to authenticated;
