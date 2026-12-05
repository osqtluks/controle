-- Plano do fiado com mudanças feitas à mão: {..., ajustes: [{valor_cents?, vencimento?} | null, ...]}.
-- A última parcela vira "o que falta" (o total real só o banco sabe). Ordem das datas: criar_conta_plano confere.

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
