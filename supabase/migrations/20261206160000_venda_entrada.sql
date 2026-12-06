-- Entrada na venda fiado: a pessoa adianta uma parte na hora. Vira a 1ª parcela (no dia da venda), já paga,
-- e as outras parcelas (semana / 15 dias / mês / data única) dividem só o que falta.
-- Não é desconto: a venda continua valendo o total (lucro igual); só a dívida fica menor.
-- Tudo numa transação só: venda + conta + pagamento da entrada (ou nada).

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
  v_aj jsonb := coalesce(p_regra -> 'ajustes', '[]'::jsonb);
  v_soma bigint := 0;
  a jsonb;
begin
  -- Entrada: 1ª parcela no dia da venda (já paga por registrar_venda_unica); as outras dividem só o que falta.
  if coalesce(nullif(p_regra ->> 'entrada_cents', '')::bigint, 0) > 0 then
    if (p_regra ->> 'entrada_cents')::bigint >= p_total then
      raise exception 'a entrada tem que ser menor que o total (para receber tudo agora, use "Recebi agora")';
    end if;
    if nullif(p_regra ->> 'entrada_data', '') is null then raise exception 'entrada sem data'; end if;
    return jsonb_build_array(jsonb_build_object('valor_cents', (p_regra ->> 'entrada_cents')::bigint, 'vencimento', (p_regra ->> 'entrada_data')::date))
      || montar_plano(p_total - (p_regra ->> 'entrada_cents')::bigint, p_regra - 'entrada_cents' - 'entrada_data');
  end if;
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
  -- Mudanças feitas à mão (valor/data de cada parcela); a ÚLTIMA fecha o total. Igual a @ct/core ajustarParcelas.
  if jsonb_typeof(v_aj) = 'array' and jsonb_array_length(v_aj) > 0 then
    for i in 0 .. v_n - 1 loop
      a := v_aj -> i;
      if a is not null and jsonb_typeof(a) = 'object' then
        if i < v_n - 1 and nullif(a ->> 'valor_cents', '') is not null then
          if (a ->> 'valor_cents')::bigint <= 0 then raise exception 'parcela % com valor inválido', i + 1; end if;
          r := jsonb_set(r, array[i::text, 'valor_cents'], to_jsonb((a ->> 'valor_cents')::bigint));
        end if;
        if nullif(a ->> 'vencimento', '') is not null then
          r := jsonb_set(r, array[i::text, 'vencimento'], to_jsonb((a ->> 'vencimento')::date));
        end if;
      end if;
    end loop;
    for i in 0 .. v_n - 2 loop
      v_soma := v_soma + (r -> i ->> 'valor_cents')::bigint;
    end loop;
    if p_total - v_soma <= 0 then raise exception 'as primeiras parcelas já passam do total: diminua alguma'; end if;
    r := jsonb_set(r, array[(v_n - 1)::text, 'valor_cents'], to_jsonb(p_total - v_soma));
  end if;
  return r;
end;
$$;

create or replace function public.registrar_venda_unica(p jsonb, p_chave uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v uuid;
  pr jsonb;
  v_promo promocoes;
  v_usos integer;
  v_cli uuid := nullif(p ->> 'cliente_id', '')::uuid;
  v_ent bigint := coalesce(nullif(p -> 'entrada' ->> 'valor_cents', '')::bigint, 0);
  v_forma text := coalesce(nullif(p -> 'entrada' ->> 'forma', ''), 'pix');
  v_dia date;
  v_conta uuid;
begin
  if v_uid is null then raise exception 'sem sessão'; end if;
  if p_chave is null then raise exception 'chave de envio obrigatória'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || p_chave::text, 0));
  select id into v from vendas where owner_id = v_uid and chave_envio = p_chave;
  if found then return v; end if;

  if v_ent < 0 then raise exception 'entrada inválida'; end if;
  if v_ent > 0 then
    if p ->> 'pagamento' <> 'fiado' then raise exception 'entrada só existe em venda fiado'; end if;
    if v_forma not in ('pix', 'dinheiro', 'cartao', 'transferencia', 'outro') then raise exception 'forma da entrada inválida'; end if;
    v_dia := coalesce(((nullif(p ->> 'data', ''))::timestamptz at time zone 'America/Sao_Paulo')::date,
                      (now() at time zone 'America/Sao_Paulo')::date);
    if jsonb_typeof(p -> 'plano') = 'object' then
      p := jsonb_set(p, '{plano}', (p -> 'plano') || jsonb_build_object('entrada_cents', v_ent, 'entrada_data', v_dia));
    else
      if nullif(p ->> 'vencimento', '') is null then raise exception 'diga quando ele paga o resto'; end if;
      p := jsonb_set(p, '{plano}', jsonb_build_object('intervalo', 'mensal', 'primeiro', p ->> 'vencimento', 'vezes', 1,
                                                      'entrada_cents', v_ent, 'entrada_data', v_dia));
    end if;
  end if;

  v := registrar_venda(p - 'promocoes' - 'entrada');
  update vendas set chave_envio = p_chave where id = v;

  for pr in select * from jsonb_array_elements(coalesce(p -> 'promocoes', '[]'::jsonb)) loop
    select * into v_promo from promocoes where id = (pr ->> 'id')::uuid and owner_id = v_uid for update;
    if not found or not v_promo.ativa then raise exception 'promoção indisponível (recarregue a página)'; end if;
    if v_promo.limite_total is not null then
      select count(*) into v_usos from venda_promocoes vp join vendas x on x.id = vp.venda_id
      where vp.promocao_id = v_promo.id and x.cancelada_em is null;
      if v_usos >= v_promo.limite_total then raise exception 'a promoção "%" esgotou', v_promo.nome; end if;
    end if;
    if v_promo.limite_por_cliente is not null then
      if v_cli is null then raise exception 'a promoção "%" precisa do cliente escolhido', v_promo.nome; end if;
      select count(*) into v_usos from venda_promocoes vp join vendas x on x.id = vp.venda_id
      where vp.promocao_id = v_promo.id and x.cancelada_em is null and x.cliente_id = v_cli;
      if v_usos >= v_promo.limite_por_cliente then raise exception 'esse cliente já usou a promoção "%"', v_promo.nome; end if;
    end if;
    insert into venda_promocoes (owner_id, venda_id, promocao_id, nome, desconto_cents, frete_gratis)
    values (v_uid, v, v_promo.id, v_promo.nome, greatest(0, coalesce((pr ->> 'desconto_cents')::bigint, 0)),
            coalesce((pr ->> 'frete_gratis')::boolean, false));
  end loop;

  if v_ent > 0 then
    select id into v_conta from contas where venda_id = v and cancelada_em is null;
    if v_conta is null then raise exception 'a venda não gerou conta para a entrada'; end if;
    perform registrar_pagamento(v_conta, v_ent, v_dia, v_forma, 'entrada');
    -- "Combinou pagar em" da venda = próxima parcela que falta (não a entrada, que já foi paga).
    update vendas set vencimento = (select min(vencimento_atual) from parcelas_saldo where conta_id = v_conta and restante_cents > 0)
    where id = v;
  end if;
  return v;
end;
$$;
