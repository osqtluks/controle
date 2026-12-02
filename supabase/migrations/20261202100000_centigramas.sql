-- Peso passa de decigramas (0,1 g) para CENTIGRAMAS (0,01 g): a balança mede 71,38 g.
-- As colunas continuam com o nome histórico "_dg"; o valor inteiro agora é em centésimos de grama.
-- O banco estava vazio de produtos/estoque/vendas quando isto foi aplicado (nada a converter).

create or replace function public.fmt_gramas(dg integer)
returns text language sql immutable set search_path = public as $$
  select replace(rtrim(rtrim(to_char(dg / 100.0, 'FM999999990.99'), '0'), '.'), '.', ',') || ' g'
$$;
revoke execute on function public.fmt_gramas(integer) from public, anon;

CREATE OR REPLACE FUNCTION public.registrar_venda_base(p jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_venda uuid;
  v_item jsonb;
  v_item_id uuid;
  v_falta integer;
  v_custo_item bigint;
  v_lote record;
  v_tira integer;
  v_custo bigint;
  v_nome text;
  v_tem integer;
  v_tipo text := coalesce(p -> 'desconto_geral' ->> 'tipo', 'none');
  v_bps integer := coalesce((p -> 'desconto_geral' ->> 'bps')::integer, 0);
  v_cupom cupons;
  v_usos integer;
  v_soma bigint;
  v_rateio bigint;
begin
  if v_uid is null then raise exception 'sessão expirada'; end if;
  if jsonb_array_length(coalesce(p -> 'itens', '[]')) = 0 then raise exception 'a venda não tem itens'; end if;
  if p ->> 'pagamento' not in ('pago', 'fiado') then raise exception 'forma de pagamento inválida'; end if;
  if p ->> 'cliente_id' is not null
     and not exists (select 1 from pessoas where id = (p ->> 'cliente_id')::uuid and owner_id = v_uid) then
    raise exception 'cliente não encontrado';
  end if;

  -- Desconto geral
  if v_tipo = 'cupom' then
    select * into v_cupom from cupons where id = (p -> 'desconto_geral' ->> 'cupom_id')::uuid and owner_id = v_uid for update;
    if not found or not v_cupom.ativo then raise exception 'cupom inválido ou desativado'; end if;
    if v_cupom.valido_de is not null and current_date < v_cupom.valido_de then raise exception 'cupom % ainda não começou', v_cupom.codigo; end if;
    if v_cupom.valido_ate is not null and current_date > v_cupom.valido_ate then raise exception 'cupom % venceu', v_cupom.codigo; end if;
    if v_cupom.limite_usos is not null then
      select count(*) into v_usos from vendas where cupom_id = v_cupom.id and cancelada_em is null;
      if v_usos >= v_cupom.limite_usos then raise exception 'cupom % já atingiu o limite de % uso(s)', v_cupom.codigo, v_cupom.limite_usos; end if;
    end if;
    v_bps := v_cupom.percentual_bps;
  elsif v_tipo = 'percent' then
    if v_bps <= 0 or v_bps > 10000 then raise exception 'desconto geral inválido'; end if;
  else
    v_tipo := 'none';
    v_bps := 0;
  end if;

  insert into vendas (owner_id, cliente_id, data, pagamento, vencimento, observacoes,
                      subtotal_cents, desconto_cents, total_cents, custo_cents,
                      desconto_geral_tipo, desconto_geral_bps, cupom_id, cupom_codigo)
  values (
    v_uid, nullif(p ->> 'cliente_id', '')::uuid, coalesce((p ->> 'data')::timestamptz, now()),
    p ->> 'pagamento',
    case when p ->> 'pagamento' = 'fiado' then nullif(p ->> 'vencimento', '')::date end,
    nullif(p ->> 'observacoes', ''), 0, 0, 0, 0,
    v_tipo, v_bps, v_cupom.id, v_cupom.codigo
  )
  returning id into v_venda;

  for v_item in select * from jsonb_array_elements(p -> 'itens') loop
    select nome into v_nome from produtos
    where id = (v_item ->> 'produto_id')::uuid and owner_id = v_uid and not arquivado;
    if not found then raise exception 'produto não encontrado ou na Lixeira'; end if;

    perform 1 from lotes where produto_id = (v_item ->> 'produto_id')::uuid for update;

    insert into venda_itens (owner_id, venda_id, produto_id, quantidade_dg, faixa, preco_lista_cents_por_grama,
                             desconto_tipo, desconto_valor, subtotal_cents, desconto_cents, total_cents, desconto_geral_cents)
    values (
      v_uid, v_venda, (v_item ->> 'produto_id')::uuid, (v_item ->> 'quantidade_dg')::integer, v_item ->> 'faixa',
      (v_item ->> 'preco_lista_cents_por_grama')::bigint, coalesce(v_item ->> 'desconto_tipo', 'none'),
      coalesce((v_item ->> 'desconto_valor')::bigint, 0), (v_item ->> 'subtotal_cents')::bigint,
      (v_item ->> 'desconto_cents')::bigint, (v_item ->> 'total_cents')::bigint,
      coalesce((v_item ->> 'desconto_geral_cents')::bigint, 0)
    )
    returning id into v_item_id;

    select coalesce(sum(restante_dg), 0) into v_tem from lotes_saldo where produto_id = (v_item ->> 'produto_id')::uuid;
    if v_tem < (v_item ->> 'quantidade_dg')::integer then
      raise exception 'estoque insuficiente de "%": tem só %', v_nome, fmt_gramas(v_tem);
    end if;

    v_falta := (v_item ->> 'quantidade_dg')::integer;
    v_custo_item := 0;
    for v_lote in
      select id, restante_dg, restante_custo_cents from lotes_saldo
      where produto_id = (v_item ->> 'produto_id')::uuid and restante_dg > 0
      order by data_compra, created_at
    loop
      exit when v_falta = 0;
      v_tira := least(v_falta, v_lote.restante_dg);
      v_custo := case when v_tira = v_lote.restante_dg then v_lote.restante_custo_cents
                      else round(v_lote.restante_custo_cents::numeric * v_tira / v_lote.restante_dg)::bigint end;
      insert into movimentos_estoque (owner_id, produto_id, lote_id, tipo, quantidade_dg, custo_cents, venda_id)
      values (v_uid, (v_item ->> 'produto_id')::uuid, v_lote.id, 'saida', -v_tira, -v_custo, v_venda);
      v_falta := v_falta - v_tira;
      v_custo_item := v_custo_item + v_custo;
    end loop;
    if v_falta > 0 then raise exception 'estoque insuficiente de "%"', v_nome; end if;

    update venda_itens set custo_cents = v_custo_item where id = v_item_id;
  end loop;

  -- Confere o desconto geral: rateio tem que somar a % sobre o total dos itens.
  select sum(total_cents), sum(desconto_geral_cents) into v_soma, v_rateio from venda_itens where venda_id = v_venda;
  if v_rateio <> round(v_soma::numeric * v_bps / 10000) then
    raise exception 'desconto geral não confere (recarregue a página e tente de novo)';
  end if;
  if exists (select 1 from venda_itens where venda_id = v_venda and desconto_geral_cents > total_cents) then
    raise exception 'desconto geral maior que o item';
  end if;

  update vendas v set
    subtotal_cents = s.sub,
    desconto_cents = s.des,
    desconto_geral_cents = s.ger,
    total_cents = s.tot,
    custo_cents = s.cus
  from (
    select sum(subtotal_cents) sub, sum(desconto_cents + desconto_geral_cents) des, sum(desconto_geral_cents) ger,
           sum(total_cents - desconto_geral_cents) tot, sum(custo_cents) cus
    from venda_itens where venda_id = v_venda
  ) s
  where v.id = v_venda;

  return v_venda;
end;
$function$;

CREATE OR REPLACE FUNCTION public.registrar_venda(p jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$

declare

  v uuid;

  vv vendas;

  v_tipo text := coalesce(nullif(p ->> 'tipo', ''), 'normal');

  v_bps integer;

  v_cli pessoas;

  v_modo text := nullif(p -> 'entrega' ->> 'modo', '');

  v_entregador uuid := nullif(p -> 'entrega' ->> 'entregador_id', '')::uuid;

  v_frete bigint := coalesce((p -> 'entrega' ->> 'frete_cents')::bigint, 0);

begin

  if v_tipo not in ('normal', 'colaborador', 'pagamento_entrega') then raise exception 'tipo de venda inválido'; end if;

  if v_modo is not null and v_modo not in ('retirada', 'entrega') then raise exception 'escolha retirada ou entrega'; end if;

  if v_frete < 0 then raise exception 'frete inválido'; end if;

  if v_modo is distinct from 'entrega' then v_frete := 0; v_entregador := null; end if;

  if v_entregador is not null and not exists (

    select 1 from pessoas where id = v_entregador and owner_id = auth.uid() and 'entregador' = any (flags)) then

    raise exception 'escolha um entregador (pessoa marcada como Entregador)';

  end if;



  if v_tipo <> 'normal' then

    select * into v_cli from pessoas where id = nullif(p ->> 'cliente_id', '')::uuid and owner_id = auth.uid();

    if not found then raise exception 'escolha a pessoa'; end if;

    if v_tipo = 'colaborador' and not ('colaborador' = any (v_cli.flags)) then raise exception '% não está marcado como Colaborador', v_cli.nome; end if;

    if v_tipo = 'pagamento_entrega' then

      if not ('entregador' = any (v_cli.flags)) then raise exception '% não está marcado como Entregador', v_cli.nome; end if;

      if p ->> 'pagamento' <> 'pago' then raise exception 'pagamento em produto não pode ser fiado'; end if;

      v_modo := null; v_frete := 0;

    end if;

    if coalesce(p -> 'desconto_geral' ->> 'tipo', 'none') <> 'none' then raise exception 'preço especial não leva desconto'; end if;

    -- Margem: a da pessoa; senão a padrão das Regras de venda (Ajustes); senão 5% / 10%.

    v_bps := case v_tipo

      when 'colaborador' then coalesce(v_cli.margem_colaborador_bps,

        (select (regras ->> 'margemColaboradorBps')::integer from preferencias where owner_id = auth.uid()), 500)

      else coalesce(v_cli.margem_entregador_bps,

        (select (regras ->> 'margemEntregadorBps')::integer from preferencias where owner_id = auth.uid()), 1000) end;

  end if;



  v := registrar_venda_base(p);



  if v_tipo <> 'normal' then

    -- Preço = custo real (FIFO, já calculado pela base) + margem.

    update venda_itens set

      total_cents = round(custo_cents * (10000 + v_bps) / 10000.0)::bigint,

      subtotal_cents = round(custo_cents * (10000 + v_bps) / 10000.0)::bigint,

      preco_lista_cents_por_grama = round(round(custo_cents * (10000 + v_bps) / 10000.0) * 100.0 / quantidade_dg)::bigint,

      desconto_cents = 0, desconto_tipo = 'none', desconto_valor = 0, desconto_geral_cents = 0, faixa = v_tipo

    where venda_id = v;

    update vendas set

      subtotal_cents = s.tot, desconto_cents = 0, desconto_geral_cents = 0, total_cents = s.tot,

      tipo = v_tipo, margem_bps = v_bps

    from (select sum(total_cents) tot from venda_itens where venda_id = v) s

    where id = v;

  end if;



  if nullif(p ->> 'desconto_motivo', '') is not null then

    update vendas set desconto_geral_motivo = left(p ->> 'desconto_motivo', 120) where id = v and desconto_geral_tipo <> 'none';

  end if;

  if v_frete > 0 then update vendas set frete_cents = v_frete where id = v; end if;



  select * into vv from vendas where id = v;

  if vv.pagamento = 'fiado' and vv.total_cents + vv.frete_cents > 0 then

    perform criar_conta_simples(vv.owner_id, 'receber', vv.cliente_id, 'Venda #' || vv.numero, 'venda', v, null,

                                vv.total_cents + vv.frete_cents, vv.vencimento);

  end if;



  if v_modo is not null then

    insert into entregas (owner_id, venda_id, modo, entregador_id, proximo_aviso)

    values (vv.owner_id, v, v_modo, v_entregador, now() + interval '10 minutes');

  end if;



  if v_tipo = 'pagamento_entrega' then

    perform pagar_entregador(vv.cliente_id, vv.total_cents, current_date, 'produto', v, 'pago em produto (venda #' || vv.numero || ')');

  end if;

  return v;

end;

$function$;

CREATE OR REPLACE FUNCTION public.fn_produto_faixas()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare v_n integer;
begin
  if jsonb_typeof(new.faixas) <> 'array' then raise exception 'faixas inválidas'; end if;
  v_n := jsonb_array_length(new.faixas);
  if v_n < 1 or v_n > 6 then raise exception 'o produto precisa de 1 a 6 faixas de preço'; end if;
  new.faixas := (
    select jsonb_agg(
      case when f ? 'pacote_cents' and f ->> 'pacote_cents' is not null then
        jsonb_build_object('min_dg', (f ->> 'min_dg')::integer,
                           'pacote_cents', (f ->> 'pacote_cents')::bigint,
                           'preco_cents', round((f ->> 'pacote_cents')::numeric * 100 / (f ->> 'min_dg')::integer)::bigint)
      else jsonb_build_object('min_dg', (f ->> 'min_dg')::integer, 'preco_cents', (f ->> 'preco_cents')::bigint) end
      order by (f ->> 'min_dg')::integer)
    from jsonb_array_elements(new.faixas) f
  );
  if exists (select 1 from jsonb_array_elements(new.faixas) f
             where (f ->> 'min_dg')::integer <= 0 or (f ->> 'preco_cents')::bigint < 0
                or coalesce((f ->> 'pacote_cents')::bigint, 0) < 0) then
    raise exception 'faixa com quantidade ou preço inválido';
  end if;
  if (select count(distinct f ->> 'min_dg') from jsonb_array_elements(new.faixas) f) <> v_n then
    raise exception 'duas faixas com a mesma quantidade';
  end if;
  new.preco_cents_por_grama := (new.faixas -> 0 ->> 'preco_cents')::bigint;
  return new;
end;
$function$;

-- ───────────── Conferência de estoque ("chegou 100, agora tem 71,38") ─────────────
-- Nada é apagado: a diferença vira um movimento 'ajuste' (só de acrescentar), com custo proporcional.

-- "Deste lote ainda tem X." Tirando, sai o custo médio do que resta; voltando, entra pelo custo de compra.
create or replace function public.ajustar_lote(p_lote uuid, p_restante integer, p_motivo text default null)
returns integer language plpgsql security definer set search_path = public as $$
declare
  l record;
  v_tem integer;
  v_custo_tem bigint;
  v_dif integer;
  v_custo bigint;
begin
  select * into l from lotes where id = p_lote and owner_id = (select auth.uid()) for update;
  if not found then raise exception 'lote não encontrado'; end if;
  if p_restante is null or p_restante < 0 then raise exception 'quantidade inválida'; end if;
  if p_restante > l.quantidade_dg then
    raise exception 'esse lote só teve % — para mais, registre uma entrada nova', fmt_gramas(l.quantidade_dg);
  end if;
  select coalesce(sum(quantidade_dg), 0), coalesce(sum(custo_cents), 0) into v_tem, v_custo_tem
  from movimentos_estoque where lote_id = p_lote;
  v_dif := p_restante - v_tem;
  if v_dif = 0 then return 0; end if;
  if v_dif < 0 then
    v_custo := case when p_restante = 0 then -v_custo_tem else round(v_custo_tem::numeric * v_dif / v_tem) end;
  else
    v_custo := round(l.custo_total_cents::numeric * v_dif / l.quantidade_dg);
  end if;
  insert into movimentos_estoque (owner_id, produto_id, lote_id, tipo, quantidade_dg, custo_cents, motivo)
  values (l.owner_id, l.produto_id, l.id, 'ajuste', v_dif, v_custo, coalesce(nullif(trim(p_motivo), ''), 'conferência de estoque'));
  return v_dif;
end;
$$;

-- "Desse produto tenho X no total." Tira dos lotes mais antigos primeiro (igual à venda);
-- devolve nos mais novos, até o que cada um teve na compra.
create or replace function public.ajustar_estoque(p_produto uuid, p_total integer, p_motivo text default null)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_tem integer;
  v_falta integer;
  v_mexe integer;
  r record;
begin
  perform 1 from produtos where id = p_produto and owner_id = (select auth.uid()) for update;
  if not found then raise exception 'produto não encontrado'; end if;
  if p_total is null or p_total < 0 then raise exception 'quantidade inválida'; end if;
  select coalesce(sum(quantidade_dg), 0) into v_tem from movimentos_estoque where produto_id = p_produto;
  v_falta := p_total - v_tem;
  if v_falta < 0 then
    for r in
      select l.id, s.restante from lotes l
      cross join lateral (select coalesce(sum(m.quantidade_dg), 0)::integer as restante from movimentos_estoque m where m.lote_id = l.id) s
      where l.produto_id = p_produto and s.restante > 0
      order by l.data_compra, l.created_at
    loop
      exit when v_falta = 0;
      v_mexe := greatest(v_falta, -r.restante);
      perform ajustar_lote(r.id, r.restante + v_mexe, p_motivo);
      v_falta := v_falta - v_mexe;
    end loop;
  elsif v_falta > 0 then
    for r in
      select l.id, l.quantidade_dg as q, s.restante from lotes l
      cross join lateral (select coalesce(sum(m.quantidade_dg), 0)::integer as restante from movimentos_estoque m where m.lote_id = l.id) s
      where l.produto_id = p_produto and s.restante < l.quantidade_dg
      order by l.data_compra desc, l.created_at desc
    loop
      exit when v_falta = 0;
      v_mexe := least(v_falta, r.q - r.restante);
      perform ajustar_lote(r.id, r.restante + v_mexe, p_motivo);
      v_falta := v_falta - v_mexe;
    end loop;
    if v_falta > 0 then
      raise exception 'passa do que entrou em % — registre uma entrada nova', fmt_gramas(v_falta);
    end if;
  end if;
  return p_total - v_tem;
end;
$$;

revoke execute on function public.ajustar_lote(uuid, integer, text) from public, anon;
revoke execute on function public.ajustar_estoque(uuid, integer, text) from public, anon;
grant execute on function public.ajustar_lote(uuid, integer, text) to authenticated;
grant execute on function public.ajustar_estoque(uuid, integer, text) to authenticated;
