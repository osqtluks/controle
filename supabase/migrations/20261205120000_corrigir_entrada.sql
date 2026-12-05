-- Corrigir uma entrada (lote) já registrada: quanto pagou e a data da compra.
-- Ex.: entrou "50 g por R$ 0,00" por engano. O custo de tudo que já saiu desse lote (vendas, consumo,
-- ajustes) é recalculado na proporção das gramas, e o lucro das vendas acompanha.
-- Fica no Histórico de alterações do produto ("Você mudou o valor pago da entrada de A para B").
-- Quantidade não muda aqui: para isso continua a conferência na balança (ajuste).
-- Entrada a prazo tem conta a pagar ligada: por enquanto só à vista.

create or replace function public.fn_lote_so_corrige_fornecedor()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    if current_setting('app.excluindo_produto', true) = 'on' then
      return old;
    end if;
    raise exception 'lotes não podem ser apagados: registre um ajuste';
  end if;
  if current_setting('app.corrigindo_entrada', true) = 'on' then
    if (to_jsonb(new) - 'fornecedor_id' - 'observacoes' - 'custo_total_cents' - 'data_compra')
       is distinct from (to_jsonb(old) - 'fornecedor_id' - 'observacoes' - 'custo_total_cents' - 'data_compra') then
      raise exception 'na correção da entrada só mudam valor pago, data, fornecedor e observações';
    end if;
    return new;
  end if;
  if (to_jsonb(new) - 'fornecedor_id' - 'observacoes') is distinct from (to_jsonb(old) - 'fornecedor_id' - 'observacoes') then
    raise exception 'numa entrada só dá para corrigir fornecedor e observações';
  end if;
  return new;
end;
$$;

-- Movimentos continuam só de acrescentar; a única exceção é o custo, dentro de corrigir_entrada.
create or replace function public.fn_somente_acrescentar()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'DELETE' and current_setting('app.excluindo_produto', true) = 'on' then
    return old;
  end if;
  if tg_op = 'UPDATE' and tg_table_name = 'movimentos_estoque' and current_setting('app.corrigindo_entrada', true) = 'on'
     and (to_jsonb(new) - 'custo_cents') = (to_jsonb(old) - 'custo_cents') then
    return new;
  end if;
  raise exception '% é só de acrescentar: registre um ajuste em vez de alterar', tg_table_name;
end;
$$;

create or replace function public.corrigir_entrada(p_lote uuid, p_custo_total bigint, p_data date default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := (select auth.uid());
  l lotes;
  v_ultimo uuid;
  r record;
begin
  select * into l from lotes where id = p_lote and owner_id = v_uid for update;
  if not found then raise exception 'entrada não encontrada'; end if;
  if p_custo_total is null or p_custo_total < 0 then raise exception 'valor pago inválido'; end if;
  if p_data is not null and p_data > (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'a data da compra não pode ser no futuro';
  end if;
  if l.pagamento = 'prazo' and p_custo_total <> l.custo_total_cents then
    raise exception 'entrada a prazo tem conta a pagar ligada: por enquanto, só dá para corrigir o valor de entrada à vista';
  end if;

  perform set_config('app.corrigindo_entrada', 'on', true);

  update lotes set custo_total_cents = p_custo_total, data_compra = coalesce(p_data, data_compra) where id = p_lote;

  -- Custo de cada movimento do lote = proporcional às gramas (a entrada leva o total exato).
  update movimentos_estoque m
  set custo_cents = case when m.tipo = 'entrada' then p_custo_total
                         else round(p_custo_total::numeric * m.quantidade_dg / l.quantidade_dg)::bigint end
  where m.lote_id = p_lote;

  -- Vendas que tiraram desse lote: custo dos itens do produto (rateado pela quantidade) e da venda.
  for r in select distinct venda_id from movimentos_estoque where lote_id = p_lote and venda_id is not null loop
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
revoke execute on function public.corrigir_entrada(uuid, bigint, date) from public, anon;
grant execute on function public.corrigir_entrada(uuid, bigint, date) to authenticated;
