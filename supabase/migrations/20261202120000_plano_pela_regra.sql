-- Plano de pagamento montado pelo banco a partir da regra, com o total REAL da venda
-- (colaborador: o total sai dos lotes, a tela não sabe o valor exato).
-- Regra: {intervalo: semanal|quinzenal|mensal, primeiro: data, vezes: n} ou {..., por_vez_cents: valor}.
-- Mesma conta de @ct/core gerarParcelas / gerarParcelasPorValor.

create or replace function public.montar_plano(p_total bigint, p_regra jsonb)
returns jsonb language plpgsql immutable set search_path = public as $$
declare
  v_int text := p_regra ->> 'intervalo';
  v_ini date := nullif(p_regra ->> 'primeiro', '')::date;
  v_por bigint := nullif(p_regra ->> 'por_vez_cents', '')::bigint;
  v_n integer := nullif(p_regra ->> 'vezes', '')::integer;
  v_base bigint;
  v_sobra bigint;
  r jsonb := '[]'::jsonb;
  i integer;
  v_val bigint;
begin
  if v_int not in ('semanal', 'quinzenal', 'mensal') then raise exception 'intervalo do plano inválido'; end if;
  if v_ini is null then raise exception 'plano sem a data da 1ª parcela'; end if;
  if p_total <= 0 then raise exception 'valor inválido'; end if;
  if v_por is not null then
    if v_por <= 0 then raise exception 'valor por vez inválido'; end if;
    v_n := ceil(p_total::numeric / v_por)::integer;
  end if;
  if v_n is null or v_n < 1 or v_n > 120 then raise exception 'número de parcelas inválido (1 a 120)'; end if;
  v_base := p_total / v_n;
  v_sobra := p_total - v_base * v_n;
  for i in 0 .. v_n - 1 loop
    v_val := case when v_por is not null then (case when i < v_n - 1 then v_por else p_total - v_por * (v_n - 1) end)
                  else v_base + (case when i < v_sobra then 1 else 0 end) end;
    r := r || jsonb_build_object('valor_cents', v_val, 'vencimento',
      case v_int when 'mensal' then (v_ini + make_interval(months => i))::date
                 when 'quinzenal' then v_ini + 15 * i else v_ini + 7 * i end);
  end loop;
  return r;
end;
$$;
revoke execute on function public.montar_plano(bigint, jsonb) from public, anon, authenticated;

-- Aceita a lista pronta ou a regra.
create or replace function public.criar_conta_plano(
  p_owner uuid, p_pessoa uuid, p_descricao text, p_venda uuid, p_total bigint, p_plano jsonb
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v uuid;
  x jsonb;
  i integer := 0;
  v_soma bigint := 0;
  v_ant date;
  v_venc date;
begin
  if jsonb_typeof(p_plano) = 'object' then p_plano := montar_plano(p_total, p_plano); end if;
  if jsonb_typeof(p_plano) <> 'array' or jsonb_array_length(p_plano) = 0 or jsonb_array_length(p_plano) > 120 then raise exception 'plano de pagamento inválido'; end if;
  for x in select * from jsonb_array_elements(p_plano) loop
    i := i + 1;
    if coalesce((x ->> 'valor_cents')::bigint, 0) <= 0 then raise exception 'parcela % do plano com valor inválido', i; end if;
    v_venc := nullif(x ->> 'vencimento', '')::date;
    if v_venc is null then raise exception 'parcela % do plano sem data', i; end if;
    if v_ant is not null and v_venc < v_ant then raise exception 'as datas do plano têm que ir em ordem'; end if;
    v_ant := v_venc;
    v_soma := v_soma + (x ->> 'valor_cents')::bigint;
  end loop;
  if v_soma <> p_total then raise exception 'as parcelas somam % mas a venda é %', v_soma, p_total; end if;

  insert into contas (owner_id, tipo, pessoa_id, descricao, origem, venda_id, modo, valor_total_cents)
  values (p_owner, 'receber', p_pessoa, p_descricao, 'venda', p_venda, 'fixas', p_total)
  returning id into v;
  i := 0;
  for x in select * from jsonb_array_elements(p_plano) loop
    i := i + 1;
    insert into parcelas (owner_id, conta_id, numero, valor_cents, vencimento_original, vencimento_atual)
    values (p_owner, v, i, (x ->> 'valor_cents')::bigint, (x ->> 'vencimento')::date, (x ->> 'vencimento')::date);
  end loop;
  insert into conta_eventos (owner_id, conta_id, tipo, dados)
  values (p_owner, v, 'criada', jsonb_build_object('valor', p_total, 'parcelas', i, 'modo', 'fixas', 'origem', 'venda'));
  -- O "combinou pagar em" da venda vira a 1ª parcela.
  update vendas set vencimento = (p_plano -> 0 ->> 'vencimento')::date where id = p_venda;
  return v;
end;
$$;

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
    if jsonb_typeof(p -> 'plano') = 'object' or jsonb_array_length(case when jsonb_typeof(p -> 'plano') = 'array' then p -> 'plano' else '[]'::jsonb end) > 1 then
      -- Plano de pagamento (ex.: R$ 100 por semana): várias parcelas, cada uma com seu vencimento.
      perform criar_conta_plano(vv.owner_id, vv.cliente_id, 'Venda #' || vv.numero, v, vv.total_cents + vv.frete_cents, p -> 'plano');
    else
      perform criar_conta_simples(vv.owner_id, 'receber', vv.cliente_id, 'Venda #' || vv.numero, 'venda', v, null,
                                  vv.total_cents + vv.frete_cents, vv.vencimento);
    end if;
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
$function$
;
