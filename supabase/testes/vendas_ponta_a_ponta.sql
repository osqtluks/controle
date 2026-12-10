-- Teste de ponta a ponta das vendas, na sessão de teste "Azure". Termina com um erro proposital:
-- o banco DESFAZ tudo (nada fica gravado) e a mensagem do erro traz o resultado.
do $$
declare
  u uuid := 'c1dd4afb-5615-4abb-81a5-8b17e90bb57c';
  prod uuid; cli uuid; l1 uuid; l2 uuid;
  va uuid; va2 uuid; vb uuid; vb2 uuid;
  k1 uuid := gen_random_uuid(); k2 uuid := gen_random_uuid(); k3 uuid := gen_random_uuid();
  r text := '';
  ok int := 0; falhas int := 0;
  n bigint; m bigint; t text;
  item jsonb;
  function_result jsonb;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);

  insert into produtos (owner_id, nome, faixas, preco_cents_por_grama, lim_acabou_dg, lim_muito_baixo_dg, lim_acabando_dg, lim_metade_dg, lim_cheio_dg)
  values (u, 'ZZ TESTE AUDITORIA', '[{"min_dg":100,"preco_cents":9000}]', 9000, 0, 100, 200, 500, 1000) returning id into prod;
  insert into pessoas (owner_id, nome, tipo) values (u, 'ZZ Cliente Teste', 'cliente') returning id into cli;

  -- 1) custo zero sem "Produção própria" tem que ser RECUSADO
  begin
    insert into lotes (owner_id, produto_id, quantidade_dg, custo_total_cents, pagamento) values (u, prod, 1000, 0, 'avista');
    falhas := falhas + 1; r := r || E'\n✗ 1 custo zero foi aceito';
  exception when check_violation then ok := ok + 1; r := r || E'\n✓ 1 custo zero recusado';
  end;
  -- 1b) produção própria com custo zero é aceita
  begin
    insert into produtos (owner_id, nome, faixas, preco_cents_por_grama, lim_acabou_dg, lim_muito_baixo_dg, lim_acabando_dg, lim_metade_dg, lim_cheio_dg) values (u, 'ZZ TESTE PRODUCAO', '[{"min_dg":100,"preco_cents":9000}]', 9000, 0, 100, 200, 500, 1000) returning id into l2;
    insert into lotes (owner_id, produto_id, quantidade_dg, custo_total_cents, pagamento, producao_propria) values (u, l2, 100, 0, 'avista', true);
    ok := ok + 1; r := r || E'\n✓ 1b produção própria aceita';
  exception when others then falhas := falhas + 1; r := r || E'\n✗ 1b produção própria: ' || sqlerrm;
  end;

  -- duas compras: 50 g a R$ 65/g (mais antiga) e 50 g a R$ 80/g
  insert into lotes (owner_id, produto_id, quantidade_dg, custo_total_cents, pagamento, data_compra) values (u, prod, 5000, 325000, 'avista', current_date - 2) returning id into l1;
  insert into lotes (owner_id, produto_id, quantidade_dg, custo_total_cents, pagamento, data_compra) values (u, prod, 5000, 400000, 'avista', current_date - 1) returning id into l2;

  -- 2) venda de 60 g a R$ 90/g: custo FIFO = 50×65 + 10×80 = 4.050,00; total 5.400,00; lucro 1.350,00
  item := jsonb_build_object('produto_id', prod, 'quantidade_dg', 6000, 'faixa', '100', 'preco_lista_cents_por_grama', 9000,
    'desconto_tipo', 'none', 'desconto_valor', 0, 'subtotal_cents', 540000, 'desconto_cents', 0, 'total_cents', 540000, 'desconto_geral_cents', 0);
  va := registrar_venda_unica(jsonb_build_object('tipo','normal','entrega',null,'cliente_id',cli,'data',null,'pagamento','pago','vencimento',null,'plano',null,'entrada',null,
    'observacoes',null,'desconto_geral',jsonb_build_object('tipo','none','bps',0),'desconto_motivo',null,'itens',jsonb_build_array(item),'promocoes','[]'::jsonb), k1);
  select custo_cents, total_cents into n, m from vendas where id = va;
  if n = 405000 and m = 540000 then ok := ok + 1; r := r || E'\n✓ 2 custo FIFO 4.050,00 / total 5.400,00 / lucro 1.350,00';
  else falhas := falhas + 1; r := r || format(E'\n✗ 2 custo %s total %s', n, m); end if;

  select estoque_dg into n from produtos_estoque where id = prod;
  if n = 4000 then ok := ok + 1; r := r || E'\n✓ 3 estoque 100 g → 40 g'; else falhas := falhas + 1; r := r || E'\n✗ 3 estoque ' || n; end if;

  -- 4) mesmo envio repetido (toque duplo): não cria outra venda nem tira estoque de novo
  va2 := registrar_venda_unica(jsonb_build_object('tipo','normal','entrega',null,'cliente_id',cli,'data',null,'pagamento','pago','vencimento',null,'plano',null,'entrada',null,
    'observacoes',null,'desconto_geral',jsonb_build_object('tipo','none','bps',0),'desconto_motivo',null,'itens',jsonb_build_array(item),'promocoes','[]'::jsonb), k1);
  select estoque_dg into n from produtos_estoque where id = prod;
  if va2 = va and n = 4000 then ok := ok + 1; r := r || E'\n✓ 4 toque duplo não duplica'; else falhas := falhas + 1; r := r || E'\n✗ 4 duplicou'; end if;

  -- 5) vender mais do que tem: recusado, estoque intacto
  begin
    perform registrar_venda_unica(jsonb_build_object('tipo','normal','entrega',null,'cliente_id',cli,'data',null,'pagamento','pago','vencimento',null,'plano',null,'entrada',null,
      'observacoes',null,'desconto_geral',jsonb_build_object('tipo','none','bps',0),'desconto_motivo',null,
      'itens',jsonb_build_array(item || jsonb_build_object('quantidade_dg', 5000, 'subtotal_cents', 450000, 'total_cents', 450000)),'promocoes','[]'::jsonb), gen_random_uuid());
    falhas := falhas + 1; r := r || E'\n✗ 5 vendeu sem estoque';
  exception when others then ok := ok + 1; r := r || E'\n✓ 5 venda sem estoque recusada (' || left(sqlerrm, 60) || ')';
  end;

  -- 6) fiado: 3 g a R$ 90 + frete 15,00 → conta a receber = 285,00; custo 3×80 = 240,00
  item := item || jsonb_build_object('quantidade_dg', 300, 'subtotal_cents', 27000, 'total_cents', 27000);
  vb := registrar_venda_unica(jsonb_build_object('tipo','normal','entrega',jsonb_build_object('modo','entrega','entregador_id',null,'frete_cents',1500),'cliente_id',cli,'data',null,
    'pagamento','fiado','vencimento',current_date + 7,'plano',null,'entrada',null,'observacoes',null,'desconto_geral',jsonb_build_object('tipo','none','bps',0),
    'desconto_motivo',null,'itens',jsonb_build_array(item),'promocoes','[]'::jsonb), k2);
  select v.custo_cents, c.valor_total_cents into n, m from vendas v join contas c on c.venda_id = v.id and c.cancelada_em is null where v.id = vb;
  if n = 24000 and m = 28500 then ok := ok + 1; r := r || E'\n✓ 6 fiado: conta 285,00 (venda + frete), custo 240,00';
  else falhas := falhas + 1; r := r || format(E'\n✗ 6 custo %s conta %s', n, m); end if;

  -- 7) cancelar a venda de 60 g: as gramas voltam, no lote certo
  perform cancelar_venda(va);
  select estoque_dg into n from produtos_estoque where id = prod;
  select restante_dg into m from lotes_saldo where id = l1;
  if n = 9700 and m = 5000 then ok := ok + 1; r := r || E'\n✓ 7 cancelar devolve 60 g (lote de R$ 65 cheio de novo)';
  else falhas := falhas + 1; r := r || format(E'\n✗ 7 estoque %s lote1 %s', n, m); end if;

  -- 8) corrigir a venda fiado para 6 g: antiga cancelada, nova ativa, conta passa para a nova
  item := item || jsonb_build_object('quantidade_dg', 600, 'subtotal_cents', 54000, 'total_cents', 54000);
  vb2 := substituir_venda(vb, jsonb_build_object('tipo','normal','entrega',jsonb_build_object('modo','entrega','entregador_id',null,'frete_cents',1500),'cliente_id',cli,'data',null,
    'pagamento','fiado','vencimento',current_date + 7,'plano',null,'entrada',null,'observacoes',null,'desconto_geral',jsonb_build_object('tipo','none','bps',0),
    'desconto_motivo',null,'itens',jsonb_build_array(item),'promocoes','[]'::jsonb), k3);
  select estoque_dg into n from produtos_estoque where id = prod;
  select count(*) into m from contas where venda_id in (vb, vb2) and cancelada_em is null;
  if vb2 <> vb and (select cancelada_em is not null from vendas where id = vb) and n = 9400 and m = 1
     and (select valor_total_cents from contas where venda_id = vb2 and cancelada_em is null) = 55500
     and (select custo_cents from vendas where id = vb2) = 39000 then
    ok := ok + 1; r := r || E'\n✓ 8 correção: estoque 94 g, uma conta só (555,00), custo 6 g = 390,00 (FIFO volta ao lote de R$ 65)';
  else falhas := falhas + 1; r := r || format(E'\n✗ 8 estoque %s contas %s custo %s', n, m, (select custo_cents from vendas where id = vb2)); end if;

  -- 9) corrigir a ENTRADA de R$ 65 para R$ 70/g: a venda que saiu dela recalcula
  perform corrigir_entrada(l1, 350000, null, null);
  select custo_cents into n from vendas where id = vb2;
  if n = 42000 then ok := ok + 1; r := r || E'\n✓ 9 corrigir valor pago recalcula a venda (6 g × 70 = 420,00)';
  else falhas := falhas + 1; r := r || E'\n✗ 9 custo após corrigir ' || n; end if;

  -- 10) corrigir entrada para R$ 0: recusado
  begin
    perform corrigir_entrada(l1, 0, null, null);
    falhas := falhas + 1; r := r || E'\n✗ 10 aceitou corrigir para R$ 0';
  exception when check_violation then ok := ok + 1; r := r || E'\n✓ 10 corrigir para R$ 0 recusado';
  end;

  -- 11) "Pago por grama" R$ 0 no produto vira vazio (não vira custo)
  update produtos set custo_ref_cents_por_grama = 0 where id = prod;
  if (select custo_ref_cents_por_grama from produtos where id = prod) is null then ok := ok + 1; r := r || E'\n✓ 11 pago por grama 0 vira vazio';
  else falhas := falhas + 1; r := r || E'\n✗ 11 pago por grama 0 gravado'; end if;

  raise exception 'RESULTADO (tudo desfeito): % ok, % falha(s)%', ok, falhas, r;
end $$;
