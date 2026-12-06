-- Ao corrigir o valor pago (na entrada ou pelo "Pago por grama" do produto), escolher quais vendas
-- já feitas com aquele estoque recebem o custo novo:
--   p_vendas_dias null → todas (como era)
--   p_vendas_dias 0    → nenhuma: o lucro das vendas já feitas fica como estava, vale daqui pra frente
--   p_vendas_dias N    → só as vendas dos últimos N dias (hoje conta como 1º dia, fuso de SP)
-- O estoque (movimentos do lote) é sempre corrigido inteiro, para o que ainda resta sair com o custo certo;
-- consumo próprio também é sempre corrigido (não entra em lucro de venda).

drop function if exists public.corrigir_entrada(uuid, bigint, date);

create or replace function public.corrigir_entrada(p_lote uuid, p_custo_total bigint, p_data date default null, p_vendas_dias int default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := (select auth.uid());
  l lotes;
  v_ultimo uuid;
  v_desde timestamptz;
  r record;
begin
  select * into l from lotes where id = p_lote and owner_id = v_uid for update;
  if not found then raise exception 'entrada não encontrada'; end if;
  if p_custo_total is null or p_custo_total < 0 then raise exception 'valor pago inválido'; end if;
  if p_vendas_dias is not null and p_vendas_dias < 0 then raise exception 'período de vendas inválido'; end if;
  if p_data is not null and p_data > (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'a data da compra não pode ser no futuro';
  end if;
  if l.pagamento = 'prazo' and p_custo_total <> l.custo_total_cents then
    raise exception 'entrada a prazo tem conta a pagar ligada: por enquanto, só dá para corrigir o valor de entrada à vista';
  end if;

  v_desde := case
    when p_vendas_dias is null then '-infinity'::timestamptz
    when p_vendas_dias = 0 then 'infinity'::timestamptz
    else (((now() at time zone 'America/Sao_Paulo')::date - (p_vendas_dias - 1))::timestamp at time zone 'America/Sao_Paulo')
  end;

  perform set_config('app.corrigindo_entrada', 'on', true);

  update lotes set custo_total_cents = p_custo_total, data_compra = coalesce(p_data, data_compra) where id = p_lote;

  -- Custo de cada movimento do lote = proporcional às gramas (a entrada leva o total exato).
  update movimentos_estoque m
  set custo_cents = case when m.tipo = 'entrada' then p_custo_total
                         else round(p_custo_total::numeric * m.quantidade_dg / l.quantidade_dg)::bigint end
  where m.lote_id = p_lote;

  -- Vendas escolhidas que tiraram desse lote: custo dos itens do produto (rateado pela quantidade) e da venda.
  for r in
    select distinct m.venda_id from movimentos_estoque m join vendas v on v.id = m.venda_id
    where m.lote_id = p_lote and v.data >= v_desde
  loop
    update venda_itens vi set custo_cents = round(c.custo::numeric * vi.quantidade_dg / nullif(c.qtd, 0))::bigint
    from (
      select -sum(m.custo_cents) as custo,
             (select sum(quantidade_dg) from venda_itens where venda_id = r.venda_id and produto_id = l.produto_id) as qtd
      from movimentos_estoque m
      where m.venda_id = r.venda_id and m.produto_id = l.produto_id and m.tipo = 'saida'
    ) c
    where vi.venda_id = r.venda_id and vi.produto_id = l.produto_id;
    update vendas set custo_cents = (select coalesce(sum(custo_cents), 0) from venda_itens where venda_id = r.venda_id)
    where id = r.venda_id;
  end loop;

  -- Consumo que saiu desse lote.
  update consumos co set custo_cents = (select coalesce(-sum(m.custo_cents), 0) from movimentos_estoque m where m.consumo_id = co.id and m.tipo = 'consumo')
  where co.id in (select consumo_id from movimentos_estoque where lote_id = p_lote and consumo_id is not null);

  -- "Pago por grama" do produto segue a entrada mais recente.
  select id into v_ultimo from lotes where produto_id = l.produto_id order by data_compra desc, created_at desc limit 1;
  if v_ultimo = p_lote then
    update produtos set custo_ref_cents_por_grama = round(p_custo_total * 100.0 / l.quantidade_dg)::bigint where id = l.produto_id;
  end if;

  perform set_config('app.corrigindo_entrada', 'off', true);
end;
$$;
revoke execute on function public.corrigir_entrada(uuid, bigint, date, int) from public, anon;
grant execute on function public.corrigir_entrada(uuid, bigint, date, int) to authenticated;

drop function if exists public.definir_custo_ref(uuid, bigint);

create or replace function public.definir_custo_ref(p_produto uuid, p_custo bigint, p_vendas_dias int default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := (select auth.uid());
  v_antigo bigint;
  v_corrigidas int := 0;
  v_prazo int := 0;
  l record;
begin
  select custo_ref_cents_por_grama into v_antigo from produtos where id = p_produto and owner_id = v_uid for update;
  if not found then raise exception 'produto não encontrado'; end if;
  if p_custo is not null and p_custo < 0 then raise exception 'valor pago inválido'; end if;

  if p_custo is not null then
    for l in
      select s.id, s.pagamento, s.quantidade_dg, s.custo_total_cents
      from lotes_saldo s
      where s.produto_id = p_produto and s.owner_id = v_uid and s.restante_dg > 0 and s.quantidade_dg > 0
        and (s.custo_total_cents = 0
             or (v_antigo is not null and round(s.custo_total_cents * 100.0 / s.quantidade_dg)::bigint = v_antigo))
        and round(s.custo_total_cents * 100.0 / s.quantidade_dg)::bigint <> p_custo
    loop
      if l.pagamento = 'prazo' then
        v_prazo := v_prazo + 1;
        continue;
      end if;
      perform corrigir_entrada(l.id, round(p_custo::numeric * l.quantidade_dg / 100)::bigint, null, p_vendas_dias);
      v_corrigidas := v_corrigidas + 1;
    end loop;
  end if;

  update produtos set custo_ref_cents_por_grama = p_custo where id = p_produto;

  return jsonb_build_object('corrigidas', v_corrigidas, 'a_prazo', v_prazo);
end;
$$;
revoke execute on function public.definir_custo_ref(uuid, bigint, int) from public, anon;
grant execute on function public.definir_custo_ref(uuid, bigint, int) to authenticated;
