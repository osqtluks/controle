-- Bateria de cenários do banco (regras de negócio + segurança).
-- Roda tudo dentro de UMA transação e no fim lança um erro de propósito: NADA fica gravado.
-- (Só os contadores de número de venda/conta avançam — números pulados são normais depois de rodar.)
-- Uso: npm run test:db   (lê o resultado da mensagem "RESULTADO ...")

select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users order by created_at limit 1), 'role', 'authenticated')::text, false);

create or replace function pg_temp.erro(cmd text) returns text language plpgsql as $f$
begin
  execute cmd;
  return null;
exception when others then
  return sqlerrm;
end $f$;

create or replace function pg_temp.item(p uuid, dg int, total bigint) returns jsonb language sql as $f$
  select jsonb_build_object('produto_id', p, 'quantidade_dg', dg, 'faixa', '30', 'preco_lista_cents_por_grama', 0,
    'desconto_tipo', 'none', 'desconto_valor', 0, 'subtotal_cents', total, 'desconto_cents', 0, 'total_cents', total,
    'desconto_geral_cents', 0)
$f$;

do $$
declare
  o uuid := auth.uid();
  r jsonb := '[]'::jsonb;
  prod uuid; prod2 uuid; cli uuid; colab uuid; moto uuid; forn uuid;
  v uuid; v2 uuid; vb uuid; vc uuid; vp uuid; ve uuid;
  c uuid; ex uuid; e uuid; pg uuid; l uuid; car uuid; car2 uuid; lan uuid; cup uuid;
  n bigint; t text; d date;
  rz uuid; rzx uuid; parq uuid; cvl uuid; pv1 uuid; pv2 uuid; pv3 uuid; peu uuid; peu2 uuid; pfr uuid; vfr uuid; efr uuid;
  outro uuid := gen_random_uuid();
  plc uuid; llc uuid; llc2 uuid; exlc uuid; exct uuid;
  pz uuid; exz uuid; prm uuid; vp1 uuid; vp2 uuid; vcol uuid; pdup uuid; kdup uuid := gen_random_uuid(); vdup1 uuid; vdup2 uuid; pbal uuid; lb1 uuid; lb2 uuid; vpl uuid; cpl uuid; vpl2 uuid; pcs uuid; cs uuid; excs uuid; vcs uuid; cm uuid; vaj uuid; pz0 uuid; lz0 uuid; vz0 uuid; cz0 uuid; lan2 uuid; pgc uuid; ts uuid := gen_random_uuid(); tp uuid; tv uuid; n_real bigint; pcv uuid; va1 uuid; va2 uuid; va3 uuid; ccv uuid; kcv uuid := gen_random_uuid(); cimp uuid; catimp uuid; pimp uuid; ctimp uuid; jimp jsonb; jimp2 jsonb; sc uuid := gen_random_uuid(); sp uuid := gen_random_uuid(); tsa uuid := gen_random_uuid(); sta uuid := gen_random_uuid(); stc uuid := gen_random_uuid(); cods text[]; jac jsonb; kk int; pcr uuid; lc1 uuid; lc2 uuid; lc3 uuid; vcr uuid; jcr jsonb; pjn uuid; ljn uuid; vjv uuid; vjn uuid; pen uuid; ven1 uuid; ven2 uuid; hsp date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if o is null then raise exception 'sem usuário para testar'; end if;

  -- ── base ──
  insert into pessoas (owner_id, nome) values (o, 'ZZTESTE Cli') returning id into cli;
  insert into pessoas (owner_id, nome, flags) values (o, 'ZZTESTE Colab', '{colaborador}') returning id into colab;
  insert into pessoas (owner_id, nome, flags) values (o, 'ZZTESTE Moto', '{entregador}') returning id into moto;
  insert into pessoas (owner_id, nome, tipo) values (o, 'ZZTESTE Forn', 'fornecedor') returning id into forn;
  insert into produtos (owner_id, nome, preco_cents_por_grama, faixas, lim_muito_baixo_dg, lim_acabando_dg, lim_metade_dg, lim_cheio_dg)
  values (o, 'ZZTESTE Flor', 0, '[{"min_dg":30,"preco_cents":10000}]', 50, 100, 300, 600) returning id into prod;
  insert into lotes (owner_id, produto_id, fornecedor_id, quantidade_dg, custo_total_cents, pagamento, data_compra)
  values (o, prod, forn, 100, 50000, 'avista', current_date - 10),          -- 10 g a R$ 50/g (mais antigo)
         (o, prod, forn, 100, 70000, 'avista', current_date - 1);           -- 10 g a R$ 70/g
  r := r || jsonb_build_object('t', 'faixas: preço do produto = menor faixa',
    'ok', (select preco_cents_por_grama from produtos where id = prod) = 10000);

  -- ── estoque FIFO e custo real ──
  v := registrar_venda(jsonb_build_object('cliente_id', cli, 'pagamento', 'pago', 'desconto_geral', jsonb_build_object('tipo', 'none'),
        'itens', jsonb_build_array(pg_temp.item(prod, 150, 150000))));
  r := r || jsonb_build_object('t', 'FIFO: 15 g custam 10×50 + 5×70 = R$ 850', 'ok', (select custo_cents from vendas where id = v) = 85000);
  r := r || jsonb_build_object('t', 'estoque baixa 15 g (sobra 5 g)', 'ok', (select estoque_dg from produtos_estoque where id = prod) = 50);
  t := pg_temp.erro(format('select registrar_venda(%L::jsonb)', jsonb_build_object('pagamento', 'pago', 'desconto_geral', jsonb_build_object('tipo', 'none'),
        'itens', jsonb_build_array(pg_temp.item(prod, 60, 60000)))));
  r := r || jsonb_build_object('t', 'venda maior que o estoque é recusada', 'ok', t like '%estoque insuficiente%', 'msg', t);

  -- ── cancelar e reativar venda ──
  ex := cancelar_venda(v);
  r := r || jsonb_build_object('t', 'cancelar devolve as gramas', 'ok', (select estoque_dg from produtos_estoque where id = prod) = 200);
  r := r || jsonb_build_object('t', 'cancelamento vai para Exclusões', 'ok', exists (select 1 from exclusoes where id = ex and entidade = 'venda'));
  perform restaurar_exclusao(ex);
  r := r || jsonb_build_object('t', 'reativar tira as gramas de novo', 'ok', (select estoque_dg from produtos_estoque where id = prod) = 50
        and (select cancelada_em from vendas where id = v) is null);

  -- ── lote é imutável ──
  t := pg_temp.erro(format('update lotes set quantidade_dg = 999 where produto_id = %L', prod));
  r := r || jsonb_build_object('t', 'lote não pode ser alterado', 'ok', t is not null, 'msg', t);

  -- ── desconto geral ──
  t := pg_temp.erro(format('select registrar_venda(%L::jsonb)', jsonb_build_object('pagamento', 'pago',
        'desconto_geral', jsonb_build_object('tipo', 'percent', 'bps', 1000), 'itens', jsonb_build_array(pg_temp.item(prod, 10, 10000)))));
  r := r || jsonb_build_object('t', 'desconto geral sem rateio certo é recusado', 'ok', t like '%desconto geral%', 'msg', t);
  v2 := registrar_venda(jsonb_build_object('pagamento', 'pago', 'desconto_geral', jsonb_build_object('tipo', 'percent', 'bps', 1000),
        'itens', jsonb_build_array(pg_temp.item(prod, 10, 10000) || jsonb_build_object('desconto_geral_cents', 1000))));
  r := r || jsonb_build_object('t', '10% na venda toda: total R$ 90', 'ok', (select total_cents from vendas where id = v2) = 9000);

  -- ── cupom com limite de usos ──
  insert into cupons (owner_id, codigo, percentual_bps, limite_usos) values (o, 'ZZTESTE', 1000, 1) returning id into cup;
  perform registrar_venda(jsonb_build_object('pagamento', 'pago', 'desconto_geral', jsonb_build_object('tipo', 'cupom', 'cupom_id', cup),
        'itens', jsonb_build_array(pg_temp.item(prod, 10, 10000) || jsonb_build_object('desconto_geral_cents', 1000))));
  t := pg_temp.erro(format('select registrar_venda(%L::jsonb)', jsonb_build_object('pagamento', 'pago',
        'desconto_geral', jsonb_build_object('tipo', 'cupom', 'cupom_id', cup),
        'itens', jsonb_build_array(pg_temp.item(prod, 10, 10000) || jsonb_build_object('desconto_geral_cents', 1000)))));
  r := r || jsonb_build_object('t', 'cupom de 1 uso não vale duas vezes', 'ok', t like '%limite%', 'msg', t);

  -- repõe estoque para os próximos cenários
  insert into lotes (owner_id, produto_id, quantidade_dg, custo_total_cents, pagamento) values (o, prod, 1000, 600000, 'avista');

  -- ── fiado + frete → conta a receber; pagamentos ──
  v := registrar_venda(jsonb_build_object('cliente_id', cli, 'pagamento', 'fiado', 'vencimento', current_date + 7,
        'desconto_geral', jsonb_build_object('tipo', 'none'), 'itens', jsonb_build_array(pg_temp.item(prod, 30, 30000)),
        'entrega', jsonb_build_object('modo', 'entrega', 'entregador_id', moto, 'frete_cents', 1500)));
  select id into c from contas where venda_id = v;
  r := r || jsonb_build_object('t', 'fiado com frete vira conta de R$ 315', 'ok', (select valor_total_cents from contas where id = c) = 31500);
  pg := registrar_pagamento(c, 10000, current_date, 'pix', 'teste');
  r := r || jsonb_build_object('t', 'pagamento parcial: falta R$ 215', 'ok', (select restante_cents from contas_saldo where id = c) = 21500);
  t := pg_temp.erro(format('select registrar_pagamento(%L, 99999, current_date, %L, null)', c, 'pix'));
  r := r || jsonb_build_object('t', 'pagar mais que o que falta é recusado', 'ok', t like '%maior que o que falta%', 'msg', t);
  perform estornar_pagamento(pg);
  r := r || jsonb_build_object('t', 'estorno volta a dívida', 'ok', (select restante_cents from contas_saldo where id = c) = 31500);
  t := pg_temp.erro(format('select definir_entrega(%L, %L::jsonb)', v, jsonb_build_object('modo', 'entrega', 'entregador_id', moto, 'frete_cents', 2000)));
  r := r || jsonb_build_object('t', 'frete de venda fiado não muda depois', 'ok', t like '%fiado%', 'msg', t);

  -- ── parcelas: alocação da mais antiga e remarcação ──
  c := criar_conta(jsonb_build_object('tipo', 'receber', 'pessoa_id', cli, 'descricao', 'ZZTESTE parcelas', 'modo', 'fixas',
        'parcelas', jsonb_build_array(jsonb_build_object('valor_cents', 10000, 'vencimento', current_date + 5),
                                      jsonb_build_object('valor_cents', 10000, 'vencimento', current_date + 35))));
  perform registrar_pagamento(c, 15000, current_date, 'pix', null);
  r := r || jsonb_build_object('t', 'pagamento quita a 1ª parcela e abate a 2ª', 'ok',
    (select restante_cents from parcelas_saldo where conta_id = c and numero = 1) = 0
    and (select restante_cents from parcelas_saldo where conta_id = c and numero = 2) = 5000);
  perform remarcar_parcela((select id from parcelas where conta_id = c and numero = 2), current_date + 45, 'teste');
  r := r || jsonb_build_object('t', 'remarcar muda só o vencimento atual (original fica)', 'ok',
    (select vencimento_original = current_date + 35 and vencimento_atual = current_date + 45 from parcelas where conta_id = c and numero = 2));
  t := pg_temp.erro(format('update parcelas set vencimento_original = current_date where conta_id = %L', c));
  r := r || jsonb_build_object('t', 'vencimento original é imutável', 'ok', t is not null, 'msg', t);

  -- ── entrega: confirmar em haver, pagar em produto, crédito, desfazer ──
  select id into e from entregas where venda_id = v;
  r := r || jsonb_build_object('t', 'venda com entrega cria aviso pendente', 'ok', (select status = 'pendente' and proximo_aviso is not null from entregas where id = e));
  perform confirmar_entrega(e, jsonb_build_object('nota', 5, 'custo_cents', 1000, 'pago', false));
  r := r || jsonb_build_object('t', 'em haver: devo R$ 10 ao entregador', 'ok', (select devendo_cents from entregadores_saldo where pessoa_id = moto) = 1000);
  vp := registrar_venda(jsonb_build_object('tipo', 'pagamento_entrega', 'cliente_id', moto, 'pagamento', 'pago',
        'desconto_geral', jsonb_build_object('tipo', 'none'), 'itens', jsonb_build_array(pg_temp.item(prod, 10, 0))));
  r := r || jsonb_build_object('t', 'pagamento em produto = custo + 10%', 'ok', (select total_cents = round(custo_cents * 1.1) from vendas where id = vp));
  r := r || jsonb_build_object('t', 'pagamento em produto quita e sobra vira crédito', 'ok',
    (select devendo_cents = 0 and credito_cents = (select total_cents from vendas where id = vp) - 1000 from entregadores_saldo where pessoa_id = moto));
  perform desfazer_entrega(e);
  r := r || jsonb_build_object('t', 'desfazer entrega devolve o valor como crédito', 'ok',
    (select credito_cents = (select total_cents from vendas where id = vp) from entregadores_saldo where pessoa_id = moto)
    and (select status from entregas where id = e) = 'pendente');
  perform cancelar_venda(vp);
  r := r || jsonb_build_object('t', 'cancelar pagamento em produto tira o crédito', 'ok', (select credito_cents from entregadores_saldo where pessoa_id = moto) = 0);

  -- ── colaborador e brinde ──
  vc := registrar_venda(jsonb_build_object('tipo', 'colaborador', 'cliente_id', colab, 'pagamento', 'pago',
        'desconto_geral', jsonb_build_object('tipo', 'none'), 'itens', jsonb_build_array(pg_temp.item(prod, 10, 0))));
  r := r || jsonb_build_object('t', 'colaborador paga custo + 5%', 'ok', (select total_cents = round(custo_cents * 1.05) and tipo = 'colaborador' from vendas where id = vc));
  t := pg_temp.erro(format('select registrar_venda(%L::jsonb)', jsonb_build_object('tipo', 'colaborador', 'cliente_id', cli, 'pagamento', 'pago',
        'desconto_geral', jsonb_build_object('tipo', 'none'), 'itens', jsonb_build_array(pg_temp.item(prod, 10, 0)))));
  r := r || jsonb_build_object('t', 'preço de colaborador só para quem é colaborador', 'ok', t like '%Colaborador%', 'msg', t);
  select faturado_cents into n from produtos_desempenho where produto_id = prod;
  vb := registrar_brinde(jsonb_build_object('cliente_id', cli, 'itens', jsonb_build_array(jsonb_build_object('produto_id', prod, 'quantidade_dg', 10))));
  r := r || jsonb_build_object('t', 'brinde: valor zero e marcado', 'ok', (select total_cents = 0 and brinde and custo_cents > 0 from vendas where id = vb));
  r := r || jsonb_build_object('t', 'brinde fica fora do faturamento do produto', 'ok', (select faturado_cents from produtos_desempenho where produto_id = prod) = n);

  -- ── faixa com preço de pacote (3 g por R$ 255) ──
  insert into produtos (owner_id, nome, preco_cents_por_grama, faixas, lim_muito_baixo_dg, lim_acabando_dg, lim_metade_dg, lim_cheio_dg)
  values (o, 'ZZTESTE Pacote', 0, '[{"min_dg":900,"pacote_cents":91000},{"min_dg":300,"pacote_cents":25500}]', 50, 100, 300, 600) returning id into prod2;
  r := r || jsonb_build_object('t', 'pacote: guarda o preço fechado e calcula o R$/g', 'ok',
    (select faixas = '[{"min_dg":300,"preco_cents":8500,"pacote_cents":25500},{"min_dg":900,"preco_cents":10111,"pacote_cents":91000}]'::jsonb
            and preco_cents_por_grama = 8500 from produtos where id = prod2));

  -- ── lixeira do produto ──
  insert into produtos (owner_id, nome, preco_cents_por_grama, faixas, lim_muito_baixo_dg, lim_acabando_dg, lim_metade_dg, lim_cheio_dg)
  values (o, 'ZZTESTE Lixo', 0, '[{"min_dg":30,"preco_cents":5000}]', 50, 100, 300, 600) returning id into prod2;
  perform definir_lixeira(prod2, true);
  r := r || jsonb_build_object('t', 'produto vai para a Lixeira', 'ok', (select arquivado from produtos where id = prod2));
  perform definir_lixeira(prod2, false);
  r := r || jsonb_build_object('t', 'produto volta da Lixeira', 'ok', not (select arquivado from produtos where id = prod2));

  -- ── lembretes com repetição ──
  insert into lembretes (owner_id, titulo, data_base, data, hora, repetir) values (o, 'ZZTESTE', '2027-01-31', '2027-01-31', '20:00', 'mensal') returning id into l;
  r := r || jsonb_build_object('t', 'lembrete agenda aviso no horário de Brasília', 'ok',
    (select proximo_aviso = timestamptz '2027-01-31 20:00:00-03' from lembretes where id = l));
  perform concluir_lembrete(l, '2027-02-28');
  r := r || jsonb_build_object('t', 'concluir lembrete mensal vai para a próxima data', 'ok', (select data from lembretes where id = l) = '2027-02-28');
  perform reabrir_lembrete(l);
  r := r || jsonb_build_object('t', 'desfazer conclusão volta a data', 'ok', (select data = '2027-01-31' and concluido_em is null from lembretes where id = l));

  -- ── finanças ──
  insert into fin_carteiras (owner_id, nome, saldo_inicial_cents) values (o, 'ZZTESTE A', 10000) returning id into car;
  insert into fin_carteiras (owner_id, nome) values (o, 'ZZTESTE B') returning id into car2;
  insert into fin_lancamentos (owner_id, tipo, carteira_id, valor_cents, data) values (o, 'saida', car, 3000, current_date) returning id into lan;
  perform fin_estornar(lan, true);
  r := r || jsonb_build_object('t', 'estornar lançamento marca sem apagar', 'ok', (select estornado_em is not null from fin_lancamentos where id = lan));
  t := pg_temp.erro(format('select fin_estornar(%L, true)', lan));
  r := r || jsonb_build_object('t', 'não estorna duas vezes', 'ok', t is not null, 'msg', t);
  t := pg_temp.erro(format($q$insert into fin_lancamentos (owner_id, tipo, carteira_id, valor_cents, data) values (%L, 'transferencia', %L, 100, current_date)$q$, o, car));
  r := r || jsonb_build_object('t', 'transferência exige carteira de destino', 'ok', t is not null, 'msg', t);
  insert into fin_lancamentos (owner_id, tipo, carteira_id, valor_cents, data) values (o, 'saida', car, 5000, current_date) returning id into lan;
  lan2 := fin_corrigir(lan, jsonb_build_object('tipo', 'saida', 'carteira_id', car2, 'valor_cents', 4500, 'data', current_date - 1, 'descricao', 'corrigido'));
  r := r || jsonb_build_object('t', 'corrigir lançamento estorna o antigo e cria o novo', 'ok',
    (select estornado_em is not null from fin_lancamentos where id = lan)
    and (select valor_cents = 4500 and carteira_id = car2 and descricao = 'corrigido' from fin_lancamentos where id = lan2));

  -- ── pessoas: arquivar ("gelo") e excluir com desfazer ──
  t := pg_temp.erro(format('select excluir_pessoa(%L)', cli));
  r := r || jsonb_build_object('t', 'não exclui pessoa com conta em aberto', 'ok', t like '%contas em aberto%', 'msg', t);
  insert into pessoas (owner_id, nome) values (o, 'ZZTESTE Gelo') returning id into pz;
  update pessoas set arquivada = true where id = pz;
  r := r || jsonb_build_object('t', 'arquivar tira da lista mas não exclui', 'ok', (select arquivada and excluida_em is null from pessoas where id = pz));
  exz := excluir_pessoa(pz);
  r := r || jsonb_build_object('t', 'excluir pessoa registra em Exclusões', 'ok',
    (select entidade = 'pessoa' and restaurado_em is null from exclusoes where id = exz) and (select excluida_em is not null from pessoas where id = pz));
  update pessoas set arquivada = false where id = pz;
  r := r || jsonb_build_object('t', 'pessoa excluída não volta por desarquivar', 'ok', (select arquivada from pessoas where id = pz));
  perform restaurar_exclusao(exz);
  r := r || jsonb_build_object('t', 'desfazer exclusão volta como estava (arquivada)', 'ok',
    (select arquivada and excluida_em is null from pessoas where id = pz) and (select restaurado_em is not null from exclusoes where id = exz));
  t := pg_temp.erro(format('select restaurar_exclusao(%L)', exz));
  r := r || jsonb_build_object('t', 'não desfaz a mesma exclusão duas vezes', 'ok', t is not null, 'msg', t);

  -- ── avisos: valor inválido não entra (derrubaria os avisos de todos) ──
  t := pg_temp.erro(format($q$insert into preferencias (owner_id, avisos) values (%L, '{"resumo_ativo": "x"}') on conflict (owner_id) do update set avisos = excluded.avisos$q$, o));
  r := r || jsonb_build_object('t', 'preferência de aviso inválida é recusada', 'ok', t like '%avisos_validos%', 'msg', t);
  t := pg_temp.erro(format($q$insert into preferencias (owner_id, avisos) values (%L, '{"entregas_min": 1}') on conflict (owner_id) do update set avisos = excluded.avisos$q$, o));
  r := r || jsonb_build_object('t', 'intervalo de aviso fora de 5–120 min é recusado', 'ok', t like '%avisos_validos%', 'msg', t);

  -- ── venda sem duplicar (toque duplo / reenvio) ──
  insert into produtos (owner_id, nome, preco_cents_por_grama, faixas, lim_muito_baixo_dg, lim_acabando_dg, lim_metade_dg, lim_cheio_dg)
  values (o, 'ZZTESTE Dup', 0, '[{"min_dg":10,"preco_cents":1000}]', 10, 20, 50, 100) returning id into pdup;
  insert into lotes (owner_id, produto_id, quantidade_dg, custo_total_cents, pagamento, data_compra) values (o, pdup, 100, 10000, 'avista', current_date);
  vdup1 := registrar_venda_unica(jsonb_build_object('pagamento', 'pago', 'desconto_geral', jsonb_build_object('tipo', 'none'),
        'itens', jsonb_build_array(pg_temp.item(pdup, 30, 3000))), kdup);
  vdup2 := registrar_venda_unica(jsonb_build_object('pagamento', 'pago', 'desconto_geral', jsonb_build_object('tipo', 'none'),
        'itens', jsonb_build_array(pg_temp.item(pdup, 30, 3000))), kdup);
  r := r || jsonb_build_object('t', 'mesma chave de envio = mesma venda (estoque baixa uma vez só)', 'ok',
    vdup1 = vdup2 and (select estoque_dg from produtos_estoque where id = pdup) = 70);

  -- ── regras de venda: margem padrão do colaborador vem das Regras ──
  insert into preferencias (owner_id, regras) values (o, '{"margemColaboradorBps": 2000}')
  on conflict (owner_id) do update set regras = excluded.regras;
  vcol := registrar_venda(jsonb_build_object('tipo', 'colaborador', 'cliente_id', colab, 'pagamento', 'pago',
        'desconto_geral', jsonb_build_object('tipo', 'none'), 'itens', jsonb_build_array(pg_temp.item(pdup, 10, 0))));
  r := r || jsonb_build_object('t', 'margem padrão do colaborador vem das Regras (20%)', 'ok',
    (select total_cents = round(custo_cents * 1.2) and margem_bps = 2000 from vendas where id = vcol));
  t := pg_temp.erro($q$update preferencias set regras = '{"brindeNaCompra": -3}' where owner_id = auth.uid()$q$);
  r := r || jsonb_build_object('t', 'regra fora da faixa é recusada', 'ok', t like '%regras_validas%', 'msg', t);

  -- ── promoções: registro do uso e limite conferido no banco ──
  insert into promocoes (owner_id, nome, classe, valor, limite_total)
  values (o, 'ZZTESTE Promo', 'produtos', '{"tipo":"percent","bps":1000}', 1) returning id into prm;
  vp1 := registrar_venda_unica(jsonb_build_object('pagamento', 'pago', 'desconto_geral', jsonb_build_object('tipo', 'none'),
        'itens', jsonb_build_array(pg_temp.item(pdup, 10, 900)),
        'promocoes', jsonb_build_array(jsonb_build_object('id', prm, 'desconto_cents', 100))), gen_random_uuid());
  r := r || jsonb_build_object('t', 'venda guarda a promoção usada', 'ok',
    exists (select 1 from venda_promocoes where venda_id = vp1 and promocao_id = prm and desconto_cents = 100));
  t := pg_temp.erro(format('select registrar_venda_unica(%L::jsonb, gen_random_uuid())', jsonb_build_object('pagamento', 'pago',
        'desconto_geral', jsonb_build_object('tipo', 'none'), 'itens', jsonb_build_array(pg_temp.item(pdup, 10, 900)),
        'promocoes', jsonb_build_array(jsonb_build_object('id', prm, 'desconto_cents', 100)))));
  r := r || jsonb_build_object('t', 'promoção com limite de 1 uso esgota', 'ok', t like '%esgotou%', 'msg', t);
  perform cancelar_venda(vp1);
  vp2 := registrar_venda_unica(jsonb_build_object('pagamento', 'pago', 'desconto_geral', jsonb_build_object('tipo', 'none'),
        'itens', jsonb_build_array(pg_temp.item(pdup, 10, 900)),
        'promocoes', jsonb_build_array(jsonb_build_object('id', prm, 'desconto_cents', 100))), gen_random_uuid());
  r := r || jsonb_build_object('t', 'cancelar a venda devolve o uso da promoção', 'ok', vp2 is not null);
  update promocoes set ativa = false where id = prm;
  t := pg_temp.erro(format('select registrar_venda_unica(%L::jsonb, gen_random_uuid())', jsonb_build_object('pagamento', 'pago',
        'desconto_geral', jsonb_build_object('tipo', 'none'), 'itens', jsonb_build_array(pg_temp.item(pdup, 10, 900)),
        'promocoes', jsonb_build_array(jsonb_build_object('id', prm, 'desconto_cents', 100)))));
  r := r || jsonb_build_object('t', 'promoção pausada não entra na venda', 'ok', t like '%indisponível%', 'msg', t);

  -- ── segurança: o que o app (papel authenticated) pode e não pode ──
  execute 'set local role authenticated';
  t := pg_temp.erro(format('update fin_lancamentos set valor_cents = 1 where id = %L', lan));
  r := r || jsonb_build_object('t', 'lançamento financeiro não pode ser editado pelo app', 'ok', t is not null, 'msg', t);
  t := pg_temp.erro(format('update vendas set total_cents = 1 where id = %L', vc));
  r := r || jsonb_build_object('t', 'venda não pode ser editada direto pelo app', 'ok', t is not null, 'msg', t);
  t := pg_temp.erro(format('delete from pagamentos where conta_id = %L', c));
  r := r || jsonb_build_object('t', 'pagamento não pode ser apagado pelo app', 'ok', t is not null, 'msg', t);
  t := pg_temp.erro('select public.push_pendentes(''errado'')');
  r := r || jsonb_build_object('t', 'disparador de avisos recusa segredo errado', 'ok', t like '%negado%', 'msg', t);
  t := pg_temp.erro('select count(*) from privado.segredos');
  r := r || jsonb_build_object('t', 'segredos não são legíveis pelo app', 'ok', t is not null, 'msg', t);
  -- outro usuário (conta beta) não enxerga nem mexe nos seus dados
  -- ── conferência de estoque (peso em centigramas: 71,38 g = 7138) ──
  insert into produtos (owner_id, nome, preco_cents_por_grama, faixas, lim_muito_baixo_dg, lim_acabando_dg, lim_metade_dg, lim_cheio_dg)
  values (o, 'ZZTESTE Balança', 0, '[{"min_dg":300,"preco_cents":10000}]', 500, 1000, 3000, 6000) returning id into pbal;
  insert into lotes (owner_id, produto_id, quantidade_dg, custo_total_cents, pagamento, data_compra)
  values (o, pbal, 10000, 100000, 'avista', current_date - 2) returning id into lb1;   -- chegou 100 g por R$ 1.000
  perform ajustar_lote(lb1, 7138, null);
  r := r || jsonb_build_object('t', 'chegou 100 g, tem 71,38 g: estoque fica 71,38 g', 'ok', (select estoque_dg from produtos_estoque where id = pbal) = 7138);
  r := r || jsonb_build_object('t', 'o que restou guarda o custo proporcional (R$ 713,80)', 'ok', (select restante_custo_cents from lotes_saldo where id = lb1) = 71380);
  insert into lotes (owner_id, produto_id, quantidade_dg, custo_total_cents, pagamento, data_compra)
  values (o, pbal, 5000, 60000, 'avista', current_date - 1) returning id into lb2;     -- mais 50 g
  perform ajustar_estoque(pbal, 10000, null);                                           -- conferi: tenho 100 g
  r := r || jsonb_build_object('t', 'conferência na balança tira do lote mais antigo', 'ok',
    (select restante_dg from lotes_saldo where id = lb1) = 5000 and (select restante_dg from lotes_saldo where id = lb2) = 5000);
  t := pg_temp.erro(format('select ajustar_estoque(%L, 20000, null)', pbal));
  r := r || jsonb_build_object('t', 'conferência acima do que entrou é recusada', 'ok', t like '%registre uma entrada%', 'msg', t);
  t := pg_temp.erro(format('select ajustar_lote(%L, 10001, null)', lb1));
  r := r || jsonb_build_object('t', 'lote não fica com mais do que chegou', 'ok', t like '%só teve 100 g%', 'msg', t);
  perform ajustar_lote(lb2, 4962, null);
  t := pg_temp.erro(format('select registrar_venda(%L::jsonb)', jsonb_build_object('pagamento', 'pago', 'desconto_geral', jsonb_build_object('tipo', 'none'),
        'itens', jsonb_build_array(pg_temp.item(pbal, 20000, 1000)))));
  r := r || jsonb_build_object('t', 'gramas com 2 casas no aviso (tem só 99,62 g)', 'ok', t like '%tem só 99,62 g%', 'msg', t);

  -- ── fiado com plano: R$ 350 a R$ 100 por semana ──
  insert into lotes (owner_id, produto_id, quantidade_dg, custo_total_cents, pagamento) values (o, pbal, 10000, 100000, 'avista');
  vpl := registrar_venda(jsonb_build_object('cliente_id', cli, 'pagamento', 'fiado', 'vencimento', current_date + 7, 'desconto_geral', jsonb_build_object('tipo', 'none'),
        'itens', jsonb_build_array(pg_temp.item(pbal, 350, 35000)),
        'plano', jsonb_build_array(
          jsonb_build_object('valor_cents', 10000, 'vencimento', current_date + 7), jsonb_build_object('valor_cents', 10000, 'vencimento', current_date + 14),
          jsonb_build_object('valor_cents', 10000, 'vencimento', current_date + 21), jsonb_build_object('valor_cents', 5000, 'vencimento', current_date + 28))));
  select id into cpl from contas where venda_id = vpl;
  r := r || jsonb_build_object('t', 'fiado com plano: 4 parcelas semanais (100+100+100+50)', 'ok',
    (select array_agg(valor_cents order by numero) from parcelas where conta_id = cpl) = array[10000,10000,10000,5000]::bigint[]
    and (select max(vencimento_original) from parcelas where conta_id = cpl) = current_date + 28);
  perform registrar_pagamento(cpl, 15000, current_date, 'pix', null);
  r := r || jsonb_build_object('t', 'pagar R$ 150 quita a 1ª e metade da 2ª', 'ok',
    (select restante_cents from parcelas_saldo where conta_id = cpl and numero = 1) = 0 and (select restante_cents from parcelas_saldo where conta_id = cpl and numero = 2) = 5000);
  -- ── definir para quem foi a venda depois ──
  perform definir_cliente_venda(vpl, moto);
  r := r || jsonb_build_object('t', 'trocar cliente da venda leva a dívida junto (com evento)', 'ok',
    (select cliente_id from vendas where id = vpl) = moto and (select pessoa_id from contas where id = cpl) = moto
    and exists (select 1 from conta_eventos where conta_id = cpl and tipo = 'pessoa_trocada' and dados ->> 'para' = moto::text));
  t := pg_temp.erro(format('select definir_cliente_venda(%L, %L)', vcol, cli));
  r := r || jsonb_build_object('t', 'venda de colaborador não troca de pessoa', 'ok', t like '%colaborador%', 'msg', t);
  cm := criar_conta(jsonb_build_object('tipo', 'receber', 'descricao', 'ZZTESTE sem pessoa', 'modo', 'livre',
        'parcelas', jsonb_build_array(jsonb_build_object('valor_cents', 1000, 'vencimento', null))));
  perform definir_pessoa_conta(cm, cli);
  r := r || jsonb_build_object('t', 'conta sem pessoa: definir depois (com evento)', 'ok',
    (select pessoa_id from contas where id = cm) = cli and exists (select 1 from conta_eventos where conta_id = cm and tipo = 'pessoa_trocada'));
  perform editar_conta(cm, 'ZZTESTE editada', 'obs nova', current_date - 14);
  r := r || jsonb_build_object('t', 'editar conta: descrição, obs e data do negócio (com evento)', 'ok',
    (select descricao || '|' || observacoes || '|' || (current_date - data_negocio) from contas where id = cm) = 'ZZTESTE editada|obs nova|14'
    and (select dados ? 'data_negocio' from conta_eventos where conta_id = cm and tipo = 'editada'));
  t := pg_temp.erro(format('select editar_conta(%L, %L, null, current_date + 1)', cm, 'x'));
  r := r || jsonb_build_object('t', 'data do negócio no futuro é recusada', 'ok', t like '%futuro%', 'msg', t);
  r := r || jsonb_build_object('t', 'criar conta com data do negócio', 'ok',
    (select data_negocio from contas where id = criar_conta(jsonb_build_object('tipo', 'receber', 'descricao', 'ZZTESTE antiga', 'modo', 'livre', 'data_negocio', current_date - 20,
        'parcelas', jsonb_build_array(jsonb_build_object('valor_cents', 1000, 'vencimento', null))))) = current_date - 20);
  perform definir_pessoa_conta(cpl, cli);
  pgc := registrar_pagamento(cm, 300, current_date, 'pix', null);
  pgc := corrigir_pagamento(pgc, 700, current_date - 2, 'dinheiro', 'era 7');
  r := r || jsonb_build_object('t', 'corrigir pagamento: estorna o antigo e registra o certo', 'ok',
    (select restante_cents from contas_saldo where id = cm) = 300
    and (select count(*) from pagamentos where conta_id = cm and estornado_em is not null) = 1
    and (select forma = 'dinheiro' from pagamentos where id = pgc));
  t := pg_temp.erro(format('select corrigir_pagamento(%L, 99999, null, null, null)', pgc));
  r := r || jsonb_build_object('t', 'corrigir para mais do que a dívida é recusado (e nada muda)', 'ok', t like '%maior que o que falta%', 'msg', t);
  r := r || jsonb_build_object('t', 'trocar pessoa da conta de venda troca o cliente da venda junto', 'ok',
    (select cliente_id from vendas where id = vpl) = cli and (select pessoa_id from contas where id = cpl) = cli);

  -- ── consumo próprio ──
  insert into produtos (owner_id, nome, preco_cents_por_grama, faixas, lim_muito_baixo_dg, lim_acabando_dg, lim_metade_dg, lim_cheio_dg)
  values (o, 'ZZTESTE Consumo', 0, '[{"min_dg":100,"preco_cents":10000}]', 50, 100, 300, 600) returning id into pcs;
  insert into lotes (owner_id, produto_id, quantidade_dg, custo_total_cents, pagamento, data_compra)
  values (o, pcs, 1000, 50000, 'avista', current_date - 5),     -- 10 g a R$ 50/g
         (o, pcs, 1000, 70000, 'avista', current_date - 1);     -- 10 g a R$ 70/g
  cs := registrar_consumo(pcs, 1250, null, 'teste');            -- 12,5 g
  r := r || jsonb_build_object('t', 'consumo tira do lote mais antigo com custo real (10×50 + 2,5×70)', 'ok',
    (select custo_cents from consumos where id = cs) = 67500 and (select estoque_dg from produtos_estoque where id = pcs) = 750);
  r := r || jsonb_build_object('t', 'consumo não vira venda', 'ok', not exists (select 1 from venda_itens where produto_id = pcs));
  t := pg_temp.erro(format('select registrar_consumo(%L, 800)', pcs));
  r := r || jsonb_build_object('t', 'consumo maior que o estoque é recusado', 'ok', t like '%estoque insuficiente%', 'msg', t);
  t := pg_temp.erro(format('select registrar_consumo(%L, 10, current_date + 2)', pcs));
  r := r || jsonb_build_object('t', 'consumo com data no futuro é recusado', 'ok', t like '%futuro%', 'msg', t);
  excs := desfazer_consumo(cs);
  r := r || jsonb_build_object('t', 'desfazer consumo devolve as gramas e vai para exclusões', 'ok',
    (select estoque_dg from produtos_estoque where id = pcs) = 2000 and (select entidade from exclusoes where id = excs) = 'consumo');
  perform restaurar_exclusao(excs);
  r := r || jsonb_build_object('t', 'voltar pelo histórico refaz o consumo', 'ok',
    (select estoque_dg from produtos_estoque where id = pcs) = 750 and (select desfeito_em from consumos where id = cs) is null);
  excs := desfazer_consumo(cs);
  vcs := registrar_venda(jsonb_build_object('pagamento', 'pago', 'desconto_geral', jsonb_build_object('tipo', 'none'),
        'itens', jsonb_build_array(pg_temp.item(pcs, 2000, 20000))));
  t := pg_temp.erro(format('select restaurar_exclusao(%L)', excs));
  r := r || jsonb_build_object('t', 'não refaz consumo se as gramas já foram vendidas', 'ok', t like '%já foi usado%', 'msg', t);
  t := pg_temp.erro(format('select excluir_produto_definitivo(%L)', pcs));
  r := r || jsonb_build_object('t', 'produto com consumo não é excluído de vez', 'ok', t is not null, 'msg', t);

  -- ── corrigir entrada (custo errado) ──
  insert into produtos (owner_id, nome, preco_cents_por_grama, faixas, lim_muito_baixo_dg, lim_acabando_dg, lim_metade_dg, lim_cheio_dg)
  values (o, 'ZZTESTE Custo zero', 0, '[{"min_dg":100,"preco_cents":10000}]', 50, 100, 300, 600) returning id into pz0;
  -- R$ 0 só entra marcado como Produção própria (trava do banco); aqui foi engano e depois se corrige o valor.
  insert into lotes (owner_id, produto_id, quantidade_dg, custo_total_cents, pagamento, data_compra, producao_propria)
  values (o, pz0, 5000, 0, 'avista', current_date - 3, true) returning id into lz0;    -- 50 g por R$ 0 (engano)
  vz0 := registrar_venda(jsonb_build_object('pagamento', 'pago', 'desconto_geral', jsonb_build_object('tipo', 'none'),
        'itens', jsonb_build_array(pg_temp.item(pz0, 300, 30000))));                  -- vendeu 3 g
  cz0 := registrar_consumo(pz0, 100);                                                    -- consumiu 1 g
  perform corrigir_entrada(lz0, 250000, current_date - 4);                              -- era R$ 2.500 (R$ 50/g)
  r := r || jsonb_build_object('t', 'corrigir valor da entrada recalcula custo da venda, do consumo e do estoque', 'ok',
    (select custo_cents from vendas where id = vz0) = 15000 and (select custo_cents from venda_itens where venda_id = vz0) = 15000
    and (select custo_cents from consumos where id = cz0) = 5000
    and (select custo_estoque_cents from produtos_estoque where id = pz0) = 230000
    and (select custo_ref_cents_por_grama from produtos where id = pz0) = 5000
    and (select data_compra from lotes where id = lz0) = current_date - 4);
  t := pg_temp.erro(format('update lotes set custo_total_cents = 1 where id = %L', lz0));
  r := r || jsonb_build_object('t', 'fora da correção, valor da entrada continua travado', 'ok', t like '%fornecedor e observações%' or t like '%permission denied%', 'msg', t);

  -- ── mudar "Pago por grama" corrige as entradas com estoque (no valor antigo ou em R$ 0) ──
  insert into produtos (owner_id, nome, preco_cents_por_grama, faixas, lim_muito_baixo_dg, lim_acabando_dg, lim_metade_dg, lim_cheio_dg, custo_ref_cents_por_grama)
  values (o, 'ZZTESTE Pago por grama', 0, '[{"min_dg":100,"preco_cents":10000}]', 50, 100, 300, 600, 4000) returning id into pcr;
  insert into lotes (owner_id, produto_id, quantidade_dg, custo_total_cents, pagamento, data_compra, producao_propria)
  values (o, pcr, 5000, 0, 'avista', current_date - 5, true) returning id into lc1;           -- 50 g a R$ 0 (engano)
  insert into lotes (owner_id, produto_id, quantidade_dg, custo_total_cents, pagamento, data_compra)
  values (o, pcr, 2000, 80000, 'avista', current_date - 4) returning id into lc2;       -- 20 g a R$ 40/g (valor antigo)
  insert into lotes (owner_id, produto_id, quantidade_dg, custo_total_cents, pagamento, data_compra)
  values (o, pcr, 1000, 30000, 'avista', current_date - 3) returning id into lc3;       -- 10 g a R$ 30/g (outra compra)
  vcr := registrar_venda(jsonb_build_object('pagamento', 'pago', 'desconto_geral', jsonb_build_object('tipo', 'none'),
        'itens', jsonb_build_array(pg_temp.item(pcr, 300, 30000))));                  -- 3 g saem do lote a R$ 0
  jcr := definir_custo_ref(pcr, 6500);
  r := r || jsonb_build_object('t', 'mudar "Pago por grama" corrige entradas a R$ 0 e no valor antigo, e o lucro da venda', 'ok',
    (jcr ->> 'corrigidas')::int = 2
    and (select custo_total_cents from lotes where id = lc1) = 325000
    and (select custo_total_cents from lotes where id = lc2) = 130000
    and (select custo_total_cents from lotes where id = lc3) = 30000
    and (select custo_cents from vendas where id = vcr) = 19500
    and (select custo_ref_cents_por_grama from produtos where id = pcr) = 6500, 'msg', jcr::text);

  -- ── corrigir valor pago escolhendo quais vendas mudam ──
  insert into produtos (owner_id, nome, preco_cents_por_grama, faixas, lim_muito_baixo_dg, lim_acabando_dg, lim_metade_dg, lim_cheio_dg)
  values (o, 'ZZTESTE Janela', 0, '[{"min_dg":100,"preco_cents":10000}]', 50, 100, 300, 600) returning id into pjn;
  insert into lotes (owner_id, produto_id, quantidade_dg, custo_total_cents, pagamento, data_compra, producao_propria)
  values (o, pjn, 5000, 0, 'avista', current_date - 30, true) returning id into ljn;          -- 50 g a R$ 0
  vjv := registrar_venda(jsonb_build_object('pagamento', 'pago', 'data', now() - interval '20 days', 'desconto_geral', jsonb_build_object('tipo', 'none'),
        'itens', jsonb_build_array(pg_temp.item(pjn, 100, 10000))));                   -- 1 g há 20 dias
  vjn := registrar_venda(jsonb_build_object('pagamento', 'pago', 'data', now() - interval '2 days', 'desconto_geral', jsonb_build_object('tipo', 'none'),
        'itens', jsonb_build_array(pg_temp.item(pjn, 100, 10000))));                   -- 1 g há 2 dias
  perform corrigir_entrada(ljn, 250000, null, 10);                                      -- R$ 50/g, só vendas dos últimos 10 dias
  r := r || jsonb_build_object('t', 'corrigir valor pago só nas vendas dos últimos 10 dias', 'ok',
    (select custo_cents from vendas where id = vjv) = 0 and (select custo_cents from vendas where id = vjn) = 5000
    and (select custo_estoque_cents from produtos_estoque where id = pjn) = 240000);
  perform corrigir_entrada(ljn, 300000, null, 0);                                       -- R$ 60/g, nenhuma venda
  r := r || jsonb_build_object('t', 'corrigir valor pago sem mexer nas vendas feitas', 'ok',
    (select custo_cents from vendas where id = vjv) = 0 and (select custo_cents from vendas where id = vjn) = 5000
    and (select custo_estoque_cents from produtos_estoque where id = pjn) = 288000);

  -- ── entrada no fiado: 1ª parcela paga na hora, o resto dividido ──
  insert into produtos (owner_id, nome, preco_cents_por_grama, faixas, lim_muito_baixo_dg, lim_acabando_dg, lim_metade_dg, lim_cheio_dg)
  values (o, 'ZZTESTE Entrada', 0, '[{"min_dg":100,"preco_cents":10000}]', 50, 100, 300, 600) returning id into pen;
  insert into lotes (owner_id, produto_id, quantidade_dg, custo_total_cents, pagamento, data_compra) values (o, pen, 2000, 20000, 'avista', current_date - 3);
  ven1 := registrar_venda_unica(jsonb_build_object('cliente_id', cli, 'pagamento', 'fiado', 'vencimento', hsp + 15, 'desconto_geral', jsonb_build_object('tipo', 'none'),
        'itens', jsonb_build_array(pg_temp.item(pen, 500, 50000)),
        'plano', jsonb_build_object('intervalo', 'quinzenal', 'primeiro', hsp + 15, 'vezes', 2),
        'entrada', jsonb_build_object('valor_cents', 20000, 'forma', 'dinheiro')), gen_random_uuid());
  r := r || jsonb_build_object('t', 'entrada no fiado: paga na hora e as parcelas dividem só o resto', 'ok',
    (select array_agg(ps.valor_cents::text || '@' || (ps.vencimento_original - hsp) || '/' || ps.restante_cents order by ps.numero)
       from parcelas_saldo ps join contas c on c.id = ps.conta_id where c.venda_id = ven1) = array['20000@0/0','15000@15/15000','15000@30/15000']
    and (select total_cents from vendas where id = ven1) = 50000
    and (select vencimento from vendas where id = ven1) = hsp + 15
    and (select forma from pagamentos pg join contas c on c.id = pg.conta_id where c.venda_id = ven1) = 'dinheiro');
  ven2 := registrar_venda_unica(jsonb_build_object('cliente_id', cli, 'pagamento', 'fiado', 'vencimento', hsp + 10, 'desconto_geral', jsonb_build_object('tipo', 'none'),
        'itens', jsonb_build_array(pg_temp.item(pen, 500, 50000)),
        'entrada', jsonb_build_object('valor_cents', 10000, 'forma', 'pix')), gen_random_uuid());
  r := r || jsonb_build_object('t', 'entrada com o resto numa data só', 'ok',
    (select array_agg(ps.valor_cents::text || '@' || (ps.vencimento_original - hsp) || '/' || ps.restante_cents order by ps.numero)
       from parcelas_saldo ps join contas c on c.id = ps.conta_id where c.venda_id = ven2) = array['10000@0/0','40000@10/40000']);
  t := pg_temp.erro(format('select registrar_venda_unica(%L::jsonb, gen_random_uuid())', jsonb_build_object('cliente_id', cli, 'pagamento', 'fiado', 'vencimento', hsp + 10,
        'desconto_geral', jsonb_build_object('tipo', 'none'), 'itens', jsonb_build_array(pg_temp.item(pen, 100, 10000)),
        'entrada', jsonb_build_object('valor_cents', 10000, 'forma', 'pix'))));
  r := r || jsonb_build_object('t', 'entrada igual ao total é recusada (use Recebi agora)', 'ok', t like '%menor que o total%', 'msg', t);

  t := pg_temp.erro(format('select registrar_venda(%L::jsonb)', jsonb_build_object('cliente_id', cli, 'pagamento', 'fiado', 'vencimento', current_date + 7,
        'desconto_geral', jsonb_build_object('tipo', 'none'), 'itens', jsonb_build_array(pg_temp.item(pbal, 100, 10000)),
        'plano', jsonb_build_array(jsonb_build_object('valor_cents', 5000, 'vencimento', current_date + 7), jsonb_build_object('valor_cents', 4000, 'vencimento', current_date + 14)))));
  r := r || jsonb_build_object('t', 'plano que não soma o total é recusado', 'ok', t like '%somam%', 'msg', t);
  vpl2 := registrar_venda(jsonb_build_object('cliente_id', cli, 'pagamento', 'fiado', 'vencimento', current_date + 3, 'desconto_geral', jsonb_build_object('tipo', 'none'),
        'itens', jsonb_build_array(pg_temp.item(pbal, 350, 35000)),
        'plano', jsonb_build_object('intervalo', 'quinzenal', 'primeiro', current_date + 3, 'por_vez_cents', 10000)));
  vaj := registrar_venda(jsonb_build_object('cliente_id', cli, 'pagamento', 'fiado', 'vencimento', current_date + 1, 'desconto_geral', jsonb_build_object('tipo', 'none'),
        'itens', jsonb_build_array(pg_temp.item(pbal, 100, 75000)),
        'plano', jsonb_build_object('intervalo', 'semanal', 'primeiro', current_date + 1, 'vezes', 3,
          'ajustes', jsonb_build_array(jsonb_build_object('valor_cents', 40000), null, jsonb_build_object('vencimento', current_date + 30, 'valor_cents', 1)))));
  r := r || jsonb_build_object('t', 'plano com mudança à mão: a última fecha o total e a data muda', 'ok',
    (select array_agg(p.valor_cents::text || '@' || (p.vencimento_original - current_date) order by p.numero) from parcelas p join contas c on c.id = p.conta_id where c.venda_id = vaj)
      = array['40000@1','25000@8','10000@30']);
  r := r || jsonb_build_object('t', 'regra "R$ 100 a cada 15 dias" vira 100+100+100+50 no banco', 'ok',
    (select array_agg(p.valor_cents order by p.numero) from parcelas p join contas c on c.id = p.conta_id where c.venda_id = vpl2) = array[10000,10000,10000,5000]::bigint[]
    and (select max(p.vencimento_original) from parcelas p join contas c on c.id = p.conta_id where c.venda_id = vpl2) = current_date + 48);
  vpl2 := registrar_venda(jsonb_build_object('cliente_id', cli, 'pagamento', 'fiado', 'vencimento', '2027-01-31', 'desconto_geral', jsonb_build_object('tipo', 'none'),
        'itens', jsonb_build_array(pg_temp.item(pbal, 100, 10000)),
        'plano', jsonb_build_object('intervalo', 'mensal', 'primeiro', '2027-01-31', 'vezes', 3)));
  r := r || jsonb_build_object('t', 'regra em 3 vezes mensal divide os centavos e respeita fim de mês', 'ok',
    (select array_agg(p.valor_cents::text || '@' || p.vencimento_original order by p.numero) from parcelas p join contas c on c.id = p.conta_id where c.venda_id = vpl2)
      = array['3334@2027-01-31','3333@2027-02-28','3333@2027-03-31']);

  -- ── mudar valor de parcela e total ──
  cvl := criar_conta(jsonb_build_object('tipo', 'receber', 'descricao', 'ZZTESTE valores', 'modo', 'fixas',
        'parcelas', jsonb_build_array(jsonb_build_object('valor_cents', 1000, 'vencimento', current_date + 10),
                                      jsonb_build_object('valor_cents', 1000, 'vencimento', current_date + 40),
                                      jsonb_build_object('valor_cents', 1000, 'vencimento', current_date + 70))));
  select id into pv1 from parcelas where conta_id = cvl and numero = 1;
  select id into pv2 from parcelas where conta_id = cvl and numero = 2;
  select id into pv3 from parcelas where conta_id = cvl and numero = 3;
  perform registrar_pagamento(cvl, 400, current_date, 'pix', null);
  t := pg_temp.erro(format('update parcelas set valor_cents = 5 where id = %L', pv2));
  r := r || jsonb_build_object('t', 'valor de parcela não muda direto', 'ok', t is not null, 'msg', t);
  perform mudar_valor_parcela(pv2, 1500, 'renegociou');
  r := r || jsonb_build_object('t', 'mudar valor da parcela acerta o total e deixa evento', 'ok',
    (select valor_total_cents from contas where id = cvl) = 3500
    and exists (select 1 from conta_eventos where conta_id = cvl and tipo = 'valor_alterado' and (dados ->> 'total_para')::bigint = 3500));
  t := pg_temp.erro(format('select mudar_valor_parcela(%L, 300, null)', pv1));
  r := r || jsonb_build_object('t', 'parcela não fica menor que o já pago', 'ok', t like '%já tem%', 'msg', t);
  perform mudar_total_conta(cvl, 2400, null);
  r := r || jsonb_build_object('t', 'mudar total redivide o que falta entre as abertas', 'ok',
    (select valor_total_cents from contas where id = cvl) = 2400
    and (select array_agg(valor_cents order by numero) from parcelas where conta_id = cvl) = array[400 + 668, 666, 666]::bigint[]
    and (select vencimento_original from parcelas where id = pv3) = current_date + 70);
  t := pg_temp.erro(format('select mudar_total_conta(%L, 100, null)', cvl));
  r := r || jsonb_build_object('t', 'total não fica menor que o já pago', 'ok', t like '%já pago%', 'msg', t);

  -- ── negócio x pessoal (modo pânico) ──
  r := r || jsonb_build_object('t', 'conta nova é de negócio (some no pânico) por padrão', 'ok', (select panico from contas where id = cm));
  perform conta_panico(cm, false);
  r := r || jsonb_build_object('t', 'marcar conta como pessoal fica no histórico', 'ok',
    (select not panico from contas where id = cm) and exists (select 1 from conta_eventos where conta_id = cm and tipo = 'panico'));
  t := pg_temp.erro(format('update contas set panico = true where id = %L', cm));
  r := r || jsonb_build_object('t', 'app não muda a marca direto (só pela função)', 'ok', (select not panico from contas where id = cm), 'msg', t);
  perform conta_panico(cm, true);

  -- ── listas e categorias ──
  insert into produtos (nome, preco_cents_por_grama, faixas, lim_muito_baixo_dg, lim_acabando_dg, lim_metade_dg, lim_cheio_dg, categoria)
  values ('ZZTESTE lista', 0, '[{"min_dg":100,"preco_cents":10000}]', 50, 100, 300, 600, 'ZZcat') returning id into plc;
  insert into listas (nome) values ('ZZlista') returning id into llc;
  insert into listas (nome) values ('ZZlista2') returning id into llc2;
  insert into lista_produtos (lista_id, produto_id) values (llc, plc), (llc2, plc);
  r := r || jsonb_build_object('t', 'produto pode estar em várias listas', 'ok', (select count(*) from lista_produtos where produto_id = plc) = 2);
  exlc := excluir_lista(llc);
  r := r || jsonb_build_object('t', 'excluir lista vai para Exclusões', 'ok',
    (select excluida_em is not null from listas where id = llc) and exists (select 1 from exclusoes where id = exlc and entidade = 'lista'));
  perform restaurar_exclusao(exlc);
  r := r || jsonb_build_object('t', 'desfazer traz a lista com os produtos', 'ok',
    (select excluida_em is null from listas where id = llc) and exists (select 1 from lista_produtos where lista_id = llc and produto_id = plc));
  perform renomear_categoria('ZZcat', 'ZZcat2');
  r := r || jsonb_build_object('t', 'renomear categoria leva os produtos junto', 'ok',
    (select categoria from produtos where id = plc) = 'ZZcat2' and exists (select 1 from produto_categorias where nome = 'ZZcat2')
    and not exists (select 1 from produto_categorias where nome = 'ZZcat'));
  exct := excluir_categoria('ZZcat2');
  r := r || jsonb_build_object('t', 'excluir categoria deixa os produtos sem categoria', 'ok',
    (select categoria from produtos where id = plc) is null and not exists (select 1 from produto_categorias where nome = 'ZZcat2'));
  perform restaurar_exclusao(exct);
  r := r || jsonb_build_object('t', 'desfazer devolve a categoria aos produtos', 'ok',
    (select categoria from produtos where id = plc) = 'ZZcat2' and exists (select 1 from produto_categorias where nome = 'ZZcat2'));

  -- ── rascunhos e Arquivo ──
  insert into rascunhos (chave, tipo, titulo, resumo, dados) values ('v:' || gen_random_uuid(), 'venda', 'ZZTESTE venda', '{"total_cents": 500}', '{"v":1}') returning id into rz;
  t := pg_temp.erro(format('delete from rascunhos where id = %L', rz));
  r := r || jsonb_build_object('t', 'venda pela metade não se apaga direto', 'ok', (select count(*) from rascunhos where id = rz) = 1, 'msg', t);
  rzx := excluir_rascunho(rz);
  r := r || jsonb_build_object('t', 'excluir venda pela metade vai para Exclusões', 'ok',
    (select excluido_em is not null from rascunhos where id = rz) and exists (select 1 from exclusoes where id = rzx and entidade = 'rascunho'));
  perform restaurar_exclusao(rzx);
  r := r || jsonb_build_object('t', 'desfazer exclusão traz a venda pela metade de volta', 'ok', (select excluido_em is null from rascunhos where id = rz));
  insert into rascunhos (chave, dados) values ('f:/zzteste#form0', '{"a":["INPUT:text:"],"v":["oi"]}');
  delete from rascunhos where chave = 'f:/zzteste#form0';
  r := r || jsonb_build_object('t', 'rascunho de formulário se apaga ao salvar', 'ok', not exists (select 1 from rascunhos where chave = 'f:/zzteste#form0'));
  insert into produtos (nome, preco_cents_por_grama, faixas, lim_muito_baixo_dg, lim_acabando_dg, lim_metade_dg, lim_cheio_dg)
  values ('ZZTESTE arquivo', 0, '[{"min_dg":100,"preco_cents":10000}]', 50, 100, 300, 600) returning id into parq;
  insert into lotes (produto_id, quantidade_dg, custo_total_cents, pagamento, data_compra) values (parq, 100, 100, 'avista', current_date);
  t := pg_temp.erro(format('select arquivar(%L, %L, true)', 'produto', parq));
  r := r || jsonb_build_object('t', 'produto com estoque não vai para o Arquivo', 'ok', t like '%sem estoque%', 'msg', t);
  perform ajustar_estoque(parq, 0, 'zzteste');
  perform arquivar('produto', parq, true);
  r := r || jsonb_build_object('t', 'produto sem estoque vai para o Arquivo', 'ok', exists (select 1 from arquivo where registro_id = parq));
  perform arquivar('produto', parq, false);
  r := r || jsonb_build_object('t', 'desarquivar tira do Arquivo', 'ok', not exists (select 1 from arquivo where registro_id = parq));
  t := pg_temp.erro(format('select arquivar(%L, %L, true)', 'conta', c));
  r := r || jsonb_build_object('t', 'conta com dinheiro em aberto não vai para o Arquivo', 'ok',
    t like '%quitada ou cancelada%' or (select restante_cents = 0 or cancelada_em is not null from contas_saldo where id = c), 'msg', t);
  t := pg_temp.erro(format($q$insert into arquivo (entidade, registro_id, nome) values ('produto', %L, 'x')$q$, parq));
  r := r || jsonb_build_object('t', 'app não escreve no Arquivo direto', 'ok', t is not null, 'msg', t);

  -- ── "Eu" entregador e descartar aviso ──
  peu := pessoa_eu();
  peu2 := pessoa_eu();
  r := r || jsonb_build_object('t', 'pessoa Eu é uma só e já vem como entregador', 'ok',
    peu = peu2 and (select sou_eu and 'entregador' = any (flags) from pessoas where id = peu) and (select count(*) from pessoas where owner_id = o and sou_eu) = 1);
  r := r || jsonb_build_object('t', 'Eu não aparece no saldo dos entregadores', 'ok', not exists (select 1 from entregadores_saldo where pessoa_id = peu));
  insert into produtos (nome, preco_cents_por_grama, faixas, lim_muito_baixo_dg, lim_acabando_dg, lim_metade_dg, lim_cheio_dg)
  values ('ZZTESTE frete', 0, '[{"min_dg":100,"preco_cents":10000}]', 50, 100, 300, 600) returning id into pfr;
  insert into lotes (produto_id, quantidade_dg, custo_total_cents, pagamento, data_compra) values (pfr, 1000, 1000, 'avista', current_date);
  vfr := registrar_venda(jsonb_build_object('pagamento', 'pago', 'desconto_geral', jsonb_build_object('tipo', 'none'),
        'itens', jsonb_build_array(pg_temp.item(pfr, 100, 10000)), 'entrega', jsonb_build_object('modo', 'entrega', 'frete_cents', 1500)));
  select id into efr from entregas where venda_id = vfr;
  perform descartar_aviso_entrega(efr);
  r := r || jsonb_build_object('t', 'descartar aviso: fica entregue por mim, sem custo e sem conta a pagar', 'ok',
    (select status = 'feita' and entregador_id = peu and custo_entregador_cents = 0 and conta_id is null from entregas where id = efr)
    and (select frete_cents from vendas where id = vfr) = 1500);
  perform desfazer_entrega(efr);
  t := pg_temp.erro(format('select confirmar_entrega(%L, %L::jsonb)', efr, '{"custo_cents": 800}'));
  r := r || jsonb_build_object('t', 'entrega feita por mim não gera custo de entregador', 'ok',
    (select custo_entregador_cents = 0 and conta_id is null from entregas where id = efr), 'msg', t);

  -- ── sessão de teste: conta à parte, apagar leva tudo dela e nada da real ──
  select count(*) into n_real from vendas where owner_id = o;
  execute 'reset role';  -- criar a conta e a sessão é coisa do servidor (chave secreta)
  insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at)
  values (ts, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'zzteste-' || ts || '@controle.invalid', now(), now());
  insert into sessoes (usuario_id, dono_id, nome) values (ts, o, 'ZZTESTE sessão');
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', ts, 'role', 'authenticated')::text, true);
  insert into pessoas (nome) values ('ZZTESTE da sessão');
  insert into produtos (nome, preco_cents_por_grama, faixas, lim_muito_baixo_dg, lim_acabando_dg, lim_metade_dg, lim_cheio_dg)
  values ('ZZTESTE sessão', 0, '[{"min_dg":100,"preco_cents":10000}]', 50, 100, 300, 600) returning id into tp;
  insert into lotes (produto_id, quantidade_dg, custo_total_cents, pagamento, data_compra) values (tp, 5000, 1000, 'avista', current_date);
  tv := registrar_venda(jsonb_build_object('pagamento', 'fiado', 'vencimento', current_date + 7, 'desconto_geral', jsonb_build_object('tipo', 'none'),
        'itens', jsonb_build_array(pg_temp.item(tp, 100, 10000))));
  perform registrar_consumo(tp, 100);
  perform registrar_pagamento((select id from contas where venda_id = tv), 5000, current_date, 'pix', null);
  r := r || jsonb_build_object('t', 'sessão de teste não vê os dados da conta real', 'ok',
    (select count(*) from produtos where owner_id = o) = 0 or not exists (select 1 from produtos where owner_id = o));
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  t := pg_temp.erro(format('select apagar_sessao(%L)', ts));
  r := r || jsonb_build_object('t', 'o app logado não apaga sessão direto (só o servidor)', 'ok', t like '%permission denied%', 'msg', t);
  t := pg_temp.erro('select * from sessoes');
  r := r || jsonb_build_object('t', 'o app logado não lê a tabela de sessões', 'ok', t like '%permission denied%', 'msg', t);
  execute 'reset role';
  perform apagar_sessao(ts);
  r := r || jsonb_build_object('t', 'apagar sessão leva tudo dela (venda, estoque, conta, consumo)', 'ok',
    not exists (select 1 from auth.users where id = ts) and not exists (select 1 from produtos where owner_id = ts)
    and not exists (select 1 from movimentos_estoque where owner_id = ts) and not exists (select 1 from contas where owner_id = ts)
    and not exists (select 1 from consumos where owner_id = ts) and not exists (select 1 from pessoas where owner_id = ts));
  r := r || jsonb_build_object('t', 'apagar sessão não mexe na conta real', 'ok', (select count(*) from vendas where owner_id = o) = n_real);
  t := pg_temp.erro(format('select apagar_sessao(%L)', o));
  r := r || jsonb_build_object('t', 'a conta real não pode ser apagada como sessão', 'ok', t like '%não é uma sessão%', 'msg', t);
  execute 'set local role authenticated';

  -- Corrigir venda (substitui: antiga cancelada, nova com a mesma data, pagamentos passam)
  insert into produtos (nome, preco_cents_por_grama, faixas, lim_muito_baixo_dg, lim_acabando_dg, lim_metade_dg, lim_cheio_dg)
  values ('ZZTESTE corrigir venda', 0, '[{"min_dg":100,"preco_cents":10000}]', 50, 100, 300, 600) returning id into pcv;
  insert into lotes (produto_id, quantidade_dg, custo_total_cents, pagamento, data_compra) values (pcv, 1000, 10000, 'avista', current_date - 10);
  va1 := registrar_venda(jsonb_build_object('pagamento', 'fiado', 'vencimento', current_date + 7, 'data', (now() - interval '5 days'),
        'desconto_geral', jsonb_build_object('tipo', 'none'), 'itens', jsonb_build_array(pg_temp.item(pcv, 300, 30000))));
  r := r || jsonb_build_object('t', 'conta de venda com data passada começa no dia da venda', 'ok',
    (select data_negocio from contas where venda_id = va1) = ((now() - interval '5 days') at time zone 'America/Sao_Paulo')::date);
  perform registrar_pagamento((select id from contas where venda_id = va1), 10000, current_date - 2, 'pix', null);
  va2 := substituir_venda(va1, jsonb_build_object('pagamento', 'fiado', 'vencimento', current_date + 7,
        'desconto_geral', jsonb_build_object('tipo', 'none'), 'itens', jsonb_build_array(pg_temp.item(pcv, 200, 20000))), kcv);
  r := r || jsonb_build_object('t', 'corrigir venda: antiga cancelada, nova com a mesma data', 'ok',
    (select cancelada_em is not null from vendas where id = va1) and (select data from vendas where id = va2) = (select data from vendas where id = va1)
    and (select corrige_venda_id from vendas where id = va2) = va1);
  r := r || jsonb_build_object('t', 'corrigir venda: estoque fica só com a saída nova', 'ok',
    (select coalesce(sum(quantidade_dg), 0) from movimentos_estoque where produto_id = pcv) = 800);
  ccv := (select id from contas where venda_id = va2);
  r := r || jsonb_build_object('t', 'corrigir venda: pagamento já feito passa para a conta nova', 'ok',
    (select sum(valor_cents) from pagamentos where conta_id = ccv and estornado_em is null) = 10000
    and (select data from pagamentos where conta_id = ccv) = current_date - 2
    and not exists (select 1 from pagamentos pa join contas c on c.id = pa.conta_id where c.venda_id = va1 and pa.estornado_em is null));
  r := r || jsonb_build_object('t', 'corrigir venda: reenvio não duplica', 'ok',
    substituir_venda(va1, '{}'::jsonb, kcv) = va2);
  t := pg_temp.erro(format('select restaurar_exclusao(%L)', (select id from exclusoes where registro_id = va1 and restaurado_em is null)));
  r := r || jsonb_build_object('t', 'venda corrigida não volta enquanto a correção vale', 'ok', t like '%corrigida por outra%', 'msg', t);
  t := pg_temp.erro(format('select substituir_venda(%L, %L::jsonb, gen_random_uuid())', va2, jsonb_build_object('pagamento', 'fiado', 'vencimento', current_date + 7,
        'desconto_geral', jsonb_build_object('tipo', 'none'), 'itens', jsonb_build_array(pg_temp.item(pcv, 50, 5000)))));
  r := r || jsonb_build_object('t', 'correção com total menor que o já pago é recusada (e nada muda)', 'ok',
    t like '%mais do que o novo total%' and (select cancelada_em from vendas where id = va2) is null, 'msg', t);
  perform desfazer_correcao_venda(va2);
  r := r || jsonb_build_object('t', 'desfazer correção: volta a antiga com o pagamento dela', 'ok',
    (select cancelada_em from vendas where id = va1) is null and (select cancelada_em is not null from vendas where id = va2)
    and (select sum(pa.valor_cents) from pagamentos pa join contas c on c.id = pa.conta_id where c.venda_id = va1 and pa.estornado_em is null) = 10000
    and (select coalesce(sum(quantidade_dg), 0) from movimentos_estoque where produto_id = pcv) = 700);
  va3 := substituir_venda(va1, jsonb_build_object('pagamento', 'pago', 'desconto_geral', jsonb_build_object('tipo', 'none'),
        'itens', jsonb_build_array(pg_temp.item(pcv, 300, 30000))), gen_random_uuid());
  r := r || jsonb_build_object('t', 'corrigir fiado para pago: pagamentos antigos ficam estornados', 'ok',
    (select pagamento from vendas where id = va3) = 'pago'
    and not exists (select 1 from pagamentos pa join contas c on c.id = pa.conta_id where c.venda_id in (va1, va3) and pa.estornado_em is null));
  perform editar_venda(va3, current_date - 9, 'obs nova');
  r := r || jsonb_build_object('t', 'editar venda: data e observação, com histórico', 'ok',
    (select (data at time zone 'America/Sao_Paulo')::date from vendas where id = va3) = current_date - 9
    and (select observacoes from vendas where id = va3) = 'obs nova'
    and exists (select 1 from historico where registro_id = va3 and depois ? 'observacoes'));
  t := pg_temp.erro(format('select editar_venda(%L, %L, null)', va3, current_date + 3));
  r := r || jsonb_build_object('t', 'editar venda: data no futuro é recusada', 'ok', t like '%futuro%', 'msg', t);

  -- Importar extrato
  insert into fin_carteiras (nome) values ('ZZTESTE Nubank') returning id into cimp;
  insert into fin_categorias (nome, tipo) values ('ZZTESTE mercado', 'saida') returning id into catimp;
  insert into pessoas (nome) values ('ZZTESTE Pix Cliente') returning id into pimp;
  ctimp := criar_conta(jsonb_build_object('tipo', 'receber', 'pessoa_id', pimp, 'descricao', 'fiado', 'modo', 'livre',
            'parcelas', jsonb_build_array(jsonb_build_object('valor_cents', 30000, 'vencimento', current_date))));
  jimp := importar_extrato(jsonb_build_object('carteira_id', cimp, 'linhas', jsonb_build_array(
    jsonb_build_object('identificador', 'zz-1', 'data', current_date, 'valor_cents', 10000, 'descricao', 'Pix do cliente', 'chave', 'zzteste pix cliente', 'lancar', true, 'conta_id', ctimp),
    jsonb_build_object('identificador', 'zz-2', 'data', current_date, 'valor_cents', -2390, 'descricao', 'Padaria', 'chave', 'zz padaria', 'lancar', true, 'categoria_id', catimp),
    jsonb_build_object('identificador', 'zz-3', 'data', current_date, 'valor_cents', -100, 'descricao', 'ignorar', 'lancar', false))));
  r := r || jsonb_build_object('t', 'importar extrato: lança na carteira e abate a conta do cliente', 'ok',
    (jimp ->> 'importadas')::int = 2
    and (select count(*) from fin_lancamentos where carteira_id = cimp and estornado_em is null) = 2
    and (select restante_cents from contas_saldo where id = ctimp) = 20000);
  r := r || jsonb_build_object('t', 'importar extrato: aprende nome → pessoa e categoria', 'ok',
    (select pessoa_id from fin_regras_import where chave = 'zzteste pix cliente') = pimp
    and (select categoria_id from fin_regras_import where chave = 'zz padaria') = catimp);
  jimp2 := importar_extrato(jsonb_build_object('carteira_id', cimp, 'linhas', jsonb_build_array(
    jsonb_build_object('identificador', 'zz-1', 'data', current_date, 'valor_cents', 10000, 'descricao', 'Pix do cliente', 'lancar', true))));
  r := r || jsonb_build_object('t', 'importar extrato: a mesma linha não entra duas vezes', 'ok',
    (jimp2 ->> 'importadas')::int = 0 and (jimp2 ->> 'repetidas')::int = 1);
  t := pg_temp.erro(format('select importar_extrato(%L::jsonb)', jsonb_build_object('carteira_id', cimp, 'linhas', jsonb_build_array(
    jsonb_build_object('identificador', 'zz-9', 'data', current_date, 'valor_cents', -500, 'descricao', 'x', 'conta_id', ctimp)))));
  r := r || jsonb_build_object('t', 'importar extrato: saída não abate conta a receber', 'ok', t like '%só abate conta a receber%', 'msg', t);
  t := pg_temp.erro(format('select importar_extrato(%L::jsonb)', jsonb_build_object('carteira_id', cimp, 'linhas', jsonb_build_array(
    jsonb_build_object('identificador', 'zz-8', 'data', current_date, 'valor_cents', 99999, 'descricao', 'demais', 'conta_id', ctimp)))));
  r := r || jsonb_build_object('t', 'importar extrato: pagamento maior que a dívida é recusado (nada grava)', 'ok',
    t like '%maior que o que falta%' and not exists (select 1 from fin_importados where identificador = 'zz-8'), 'msg', t);
  perform desfazer_importacao((jimp ->> 'lote')::uuid);
  r := r || jsonb_build_object('t', 'desfazer importação estorna lançamentos e pagamento', 'ok',
    (select count(*) from fin_lancamentos where carteira_id = cimp and estornado_em is null) = 0
    and (select restante_cents from contas_saldo where id = ctimp) = 30000
    and (importar_extrato(jsonb_build_object('carteira_id', cimp, 'linhas', jsonb_build_array(
      jsonb_build_object('identificador', 'zz-2', 'data', current_date, 'valor_cents', -2390, 'descricao', 'Padaria', 'lancar', true)))) ->> 'importadas')::int = 1);

  -- Aparelhos autorizados (QR)
  execute 'reset role';
  -- a conta real já pode estar protegida: dentro do teste começamos do zero (tudo é desfeito no fim)
  delete from acessos where owner_id = o;
  delete from acesso_config where owner_id = o;
  insert into auth.sessions (id, user_id, created_at, updated_at) values (sc, o, now(), now()), (sp, o, now(), now());
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated', 'session_id', sp)::text, true);
  r := r || jsonb_build_object('t', 'aparelhos: sem celular cadastrado, tudo liberado (ninguém fica trancado)', 'ok', guarda.sessao_ok());
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated', 'session_id', sc)::text, true);
  cods := acesso_tornar_celular();
  r := r || jsonb_build_object('t', 'aparelhos: 1º aparelho vira celular e recebe 8 códigos de recuperação', 'ok',
    cardinality(cods) = 8 and guarda.sessao_ok() and acesso_codigos_restantes() = 8);
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated', 'session_id', sp)::text, true);
  perform set_config('request.path', '/rpc/qualquer', true);
  t := pg_temp.erro('select guarda.checa_requisicao()');
  r := r || jsonb_build_object('t', 'aparelhos: PC não liberado não acessa nada', 'ok', not guarda.sessao_ok() and t like '%não autorizado%', 'msg', t);
  perform set_config('request.path', '/rpc/acesso_pedir', true);
  r := r || jsonb_build_object('t', 'aparelhos: PC não liberado ainda pode pedir acesso', 'ok', pg_temp.erro('select guarda.checa_requisicao()') is null);
  jac := acesso_pedir('Chrome no Windows', '1.2.3.4');
  t := pg_temp.erro(format('select acesso_aprovar(%L, %L)', jac ->> 'codigo', 'pc'));
  r := r || jsonb_build_object('t', 'aparelhos: o próprio PC não se libera', 'ok', t like '%só o celular%', 'msg', t);
  t := pg_temp.erro('select acesso_tornar_celular()');
  r := r || jsonb_build_object('t', 'aparelhos: com celular cadastrado, outro aparelho não vira celular sozinho', 'ok', t like '%já existe um celular%', 'msg', t);
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated', 'session_id', sc)::text, true);
  r := r || jsonb_build_object('t', 'aparelhos: celular vê de onde veio o pedido', 'ok', acesso_ver_pedido(jac ->> 'codigo') ->> 'ip' = '1.2.3.4');
  perform acesso_aprovar(jac ->> 'codigo', 'pc');
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated', 'session_id', sp)::text, true);
  r := r || jsonb_build_object('t', 'aparelhos: celular lê o QR e libera o PC por 60 min', 'ok',
    guarda.sessao_ok() and (select expira_em between now() + interval '59 minutes' and now() + interval '61 minutes' from acessos where session_id = sp));
  t := pg_temp.erro(format('select acesso_aprovar(%L, %L)', jac ->> 'codigo', 'pc'));
  r := r || jsonb_build_object('t', 'aparelhos: QR usado não serve de novo', 'ok', t is not null, 'msg', t);
  -- ADM geral: o celular da conta principal libera aparelhos das sessões de teste
  execute 'reset role';
  insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at)
  values (tsa, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'zzteste-' || tsa || '@controle.invalid', now(), now());
  insert into sessoes (usuario_id, dono_id, nome) values (tsa, o, 'ZZTESTE adm');
  insert into auth.sessions (id, user_id, created_at, updated_at) values (sta, tsa, now(), now()), (stc, tsa, now(), now());
  insert into acessos (session_id, owner_id, tipo, aprovado_em) values (stc, tsa, 'celular', now()); -- a sessão também tem "celular"
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', tsa, 'role', 'authenticated', 'session_id', sta)::text, true);
  jac := acesso_pedir('Firefox no Windows', '5.6.7.8');
  r := r || jsonb_build_object('t', 'ADM geral: PC dentro de uma sessão de teste fica trancado até liberar', 'ok', not guarda.sessao_ok());
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated', 'session_id', sc)::text, true);
  r := r || jsonb_build_object('t', 'ADM geral: celular principal vê o QR da sessão de teste e de qual conta é', 'ok',
    acesso_ver_pedido(jac ->> 'codigo') ->> 'conta' = 'ZZTESTE adm');
  r := r || jsonb_build_object('t', 'ADM geral: o pedido da sessão aparece na lista do celular', 'ok',
    exists (select 1 from acesso_painel() x where x.session_id = sta and x.pedindo and x.conta = 'ZZTESTE adm'));
  perform acesso_liberar(sta, 'pc');
  perform set_config('request.jwt.claims', json_build_object('sub', tsa, 'role', 'authenticated', 'session_id', sta)::text, true);
  r := r || jsonb_build_object('t', 'ADM geral: liberado pela lista, o PC da sessão entra', 'ok', guarda.sessao_ok());
  perform set_config('request.jwt.claims', json_build_object('sub', tsa, 'role', 'authenticated', 'session_id', stc)::text, true);
  t := pg_temp.erro(format('select acesso_liberar(%L, %L)', sp, 'pc'));
  r := r || jsonb_build_object('t', 'ADM geral: sessão de teste não libera nem vê aparelhos da conta principal', 'ok',
    t is not null and not exists (select 1 from acesso_painel() x where x.session_id in (sc, sp)), 'msg', t);
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated', 'session_id', sp)::text, true);
  t := pg_temp.erro(format('select acesso_liberar(%L, %L)', sta, 'pc'));
  r := r || jsonb_build_object('t', 'ADM geral: só o celular libera pela lista (o PC não)', 'ok', t like '%só o celular%', 'msg', t);
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated', 'session_id', sc)::text, true);
  perform acesso_desconectar(sta);
  execute 'reset role';
  r := r || jsonb_build_object('t', 'ADM geral: celular principal desconecta aparelho da sessão de teste', 'ok', not exists (select 1 from auth.sessions where id = sta));
  delete from auth.users where id = tsa;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated', 'session_id', sp)::text, true);
  execute 'reset role';
  update acessos set expira_em = now() - interval '1 second' where session_id = sp;
  execute 'set local role authenticated';
  r := r || jsonb_build_object('t', 'aparelhos: venceu o prazo, PC volta a pedir QR', 'ok', not guarda.sessao_ok());
  r := r || jsonb_build_object('t', 'aparelhos: computador não entra sem QR', 'ok',
    not acesso_celular_auto('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140', 'Chrome no Windows') and not guarda.sessao_ok());
  perform acesso_celular_auto('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Mobile Safari', 'Safari no iPhone');
  r := r || jsonb_build_object('t', 'aparelhos: celular entra sem QR (vira celular de confiança)', 'ok',
    guarda.sessao_ok()
    and (select tipo = 'celular' and expira_em is null from acessos where session_id = sp));
  perform acesso_recuperar('ERRADO1234');
  execute 'reset role';
  r := r || jsonb_build_object('t', 'aparelhos: código de recuperação errado conta tentativa', 'ok', (select falhas from acesso_config where owner_id = o) = 1);
  execute 'set local role authenticated';
  perform acesso_recuperar(lower(cods[1]));
  r := r || jsonb_build_object('t', 'aparelhos: código de recuperação faz deste o celular e derruba os outros', 'ok',
    guarda.sessao_ok() and acesso_codigos_restantes() = 7 and not exists (select 1 from acessos where session_id = sc));
  -- senha rápida
  perform pin_definir(null, '2580', 5, true, false);
  execute 'reset role';
  t := (select (pin_hash like '$2%' and pin_hash not like '%2580%')::text from acesso_config where owner_id = o);
  execute 'set local role authenticated';
  r := r || jsonb_build_object('t', 'senha rápida: guardada só como hash bcrypt', 'ok', t = 'true' and guarda.sessao_ok());
  perform pin_trancar();
  perform set_config('request.path', '/rpc/qualquer', true);
  t := pg_temp.erro('select guarda.checa_requisicao()');
  perform set_config('request.path', '/rpc/pin_conferir', true);
  r := r || jsonb_build_object('t', 'senha rápida: trancado não acessa nada, mas pode digitar a senha', 'ok',
    not guarda.sessao_ok() and t like '%não autorizado%' and pg_temp.erro('select guarda.checa_requisicao()') is null, 'msg', t);
  r := r || jsonb_build_object('t', 'senha rápida: errada não abre e conta tentativa', 'ok',
    (pin_conferir('1111') ->> 'restam')::int = 4 and not guarda.sessao_ok());
  jac := pin_conferir('2580');
  r := r || jsonb_build_object('t', 'senha rápida: certa abre', 'ok', (jac ->> 'ok')::boolean and guarda.sessao_ok());
  t := pg_temp.erro('select pin_definir(''0000'', ''1357'', 5, true, false)');
  r := r || jsonb_build_object('t', 'senha rápida: trocar exige a atual', 'ok', t like '%atual errada%', 'msg', t);
  t := pg_temp.erro('select pin_definir(''2580'', ''1111'', 5, true, false)');
  r := r || jsonb_build_object('t', 'senha rápida: recusa número repetido', 'ok', t like '%repetido%', 'msg', t);
  for kk in 1..5 loop
    jac := pin_conferir('9999');
  end loop;
  r := r || jsonb_build_object('t', 'senha rápida: 5 erros seguidos bloqueiam por 5 minutos (nem a certa abre)', 'ok',
    (jac ->> 'bloqueado_ate') is not null and (pin_conferir('2580') ->> 'ok')::boolean is false);
  execute 'reset role';
  update acesso_config set pin_bloqueado_ate = null, pin_falhas = 9 where owner_id = o;
  execute 'set local role authenticated';
  jac := pin_conferir('9999');
  r := r || jsonb_build_object('t', 'senha rápida: 10 erros desconectam o aparelho', 'ok',
    (jac ->> 'desconectado')::boolean and not exists (select 1 from acessos where session_id = sp));
  perform set_config('request.jwt.claims', json_build_object('sub', outro, 'role', 'authenticated', 'session_id', gen_random_uuid())::text, true);
  t := pg_temp.erro(format('select acesso_ver_pedido(%L)', jac ->> 'codigo'));
  r := r || jsonb_build_object('t', 'aparelhos: outro usuário não vê nem libera seus pedidos', 'ok', t like '%QR vencido%' and (select count(*) from acessos) = 0, 'msg', t);
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  perform set_config('request.path', '', true);

  perform set_config('request.jwt.claims', json_build_object('sub', outro, 'role', 'authenticated')::text, true);
  r := r || jsonb_build_object('t', 'outro usuário não vê seus produtos', 'ok', (select count(*) from produtos) = 0);
  r := r || jsonb_build_object('t', 'outro usuário não vê suas listas e categorias', 'ok',
    (select count(*) from listas) = 0 and (select count(*) from lista_produtos) = 0 and (select count(*) from produto_categorias) = 0);
  t := pg_temp.erro(format('insert into lista_produtos (lista_id, produto_id) values (%L, %L)', llc, plc));
  r := r || jsonb_build_object('t', 'outro usuário não põe nada na sua lista', 'ok', t is not null, 'msg', t);
  r := r || jsonb_build_object('t', 'outro usuário não vê suas vendas', 'ok', (select count(*) from vendas) = 0);
  r := r || jsonb_build_object('t', 'outro usuário não vê suas pessoas', 'ok', (select count(*) from pessoas) = 0);
  r := r || jsonb_build_object('t', 'outro usuário não vê suas finanças', 'ok', (select count(*) from fin_lancamentos) = 0);
  t := pg_temp.erro(format('select cancelar_venda(%L)', vc));
  r := r || jsonb_build_object('t', 'outro usuário não cancela sua venda', 'ok', t like '%não encontrada%', 'msg', t);
  t := pg_temp.erro(format('select definir_pessoa_conta(%L, null)', cm));
  r := r || jsonb_build_object('t', 'outro usuário não troca a pessoa da sua conta', 'ok', t like '%não encontrada%', 'msg', t);
  t := pg_temp.erro(format('select importar_extrato(%L::jsonb)', jsonb_build_object('carteira_id', cimp, 'linhas', '[]'::jsonb)));
  r := r || jsonb_build_object('t', 'outro usuário não importa na sua carteira', 'ok', t like '%carteira não encontrada%', 'msg', t);
  r := r || jsonb_build_object('t', 'outro usuário não vê suas importações', 'ok', (select count(*) from fin_importados) = 0 and (select count(*) from fin_regras_import) = 0);
  t := pg_temp.erro(format('select editar_venda(%L, null, %L)', va3, 'x'));
  r := r || jsonb_build_object('t', 'outro usuário não edita sua venda', 'ok', t like '%não encontrada%', 'msg', t);
  t := pg_temp.erro(format('select substituir_venda(%L, %L::jsonb, gen_random_uuid())', va3, '{}'));
  r := r || jsonb_build_object('t', 'outro usuário não corrige sua venda', 'ok', t like '%não encontrada%', 'msg', t);
  t := pg_temp.erro(format('select corrigir_entrada(%L, 1)', lz0));
  r := r || jsonb_build_object('t', 'outro usuário não corrige sua entrada', 'ok', t like '%não encontrada%', 'msg', t);
  r := r || jsonb_build_object('t', 'outro usuário não vê seus consumos', 'ok', (select count(*) from consumos) = 0);
  t := pg_temp.erro(format('select desfazer_consumo(%L)', cs));
  r := r || jsonb_build_object('t', 'outro usuário não desfaz seu consumo', 'ok', t like '%não encontrado%', 'msg', t);
  t := pg_temp.erro(format('select registrar_consumo(%L, 10)', pcs));
  r := r || jsonb_build_object('t', 'outro usuário não consome do seu produto', 'ok', t like '%não encontrado%', 'msg', t);
  t := pg_temp.erro(format('select registrar_pagamento(%L, 100, current_date, %L, null)', c, 'pix'));
  r := r || jsonb_build_object('t', 'outro usuário não registra pagamento na sua conta', 'ok', t like '%não encontrada%', 'msg', t);
  t := pg_temp.erro(format($q$insert into lotes (produto_id, quantidade_dg, custo_total_cents, pagamento, data_compra) values (%L, 10, 100, 'avista', current_date - 400)$q$, prod));
  r := r || jsonb_build_object('t', 'outro usuário não cria lote no seu produto', 'ok', t like '%referência inválida%', 'msg', t);
  t := pg_temp.erro(format($q$insert into pessoas (nome, indicado_por) values ('x', %L)$q$, cli));
  r := r || jsonb_build_object('t', 'outro usuário não liga pessoa dele à sua', 'ok', t like '%referência inválida%', 'msg', t);
  t := pg_temp.erro(format($q$insert into movimentos_estoque (produto_id, tipo, quantidade_dg, custo_cents) values (%L, 'entrada', 10, 0)$q$, prod));
  r := r || jsonb_build_object('t', 'app não insere movimento de estoque direto', 'ok', t is not null, 'msg', t);
  execute 'reset role';

  -- Mensagem curta (o banco corta mensagens longas): total + posição e erro só das falhas.
  raise exception 'RESULTADO %', jsonb_build_object(
    'total', jsonb_array_length(r),
    'falhas', coalesce((select jsonb_agg(jsonb_build_object('i', k - 1, 'msg', left(x ->> 'msg', 120)))
                        from jsonb_array_elements(r) with ordinality a(x, k) where not (x ->> 'ok')::boolean), '[]'::jsonb))::text;
end $$;
