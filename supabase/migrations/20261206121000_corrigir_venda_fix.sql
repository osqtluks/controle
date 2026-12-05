-- Correção: laço dos pagamentos movidos lia a coluna errada.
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
    for pg in select value as x from jsonb_array_elements(v_pags) loop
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
