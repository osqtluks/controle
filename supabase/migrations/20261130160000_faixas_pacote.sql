-- Faixa com preço de pacote: [{ "min_dg": 30, "preco_cents": 8500, "pacote_cents": 25500 }]
-- (3 g por R$ 255). Com pacote, preco_cents = pacote ÷ gramas (arredondado), só para mostrar/comparar.
create or replace function public.fn_produto_faixas()
returns trigger language plpgsql set search_path = public as $$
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
                           'preco_cents', round((f ->> 'pacote_cents')::numeric * 10 / (f ->> 'min_dg')::integer)::bigint)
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
$$;
