-- Mudar o "Pago por grama" no produto passa a corrigir o custo das entradas que ainda têm estoque.
-- Antes era só um número de referência: a venda usa o custo do lote (FIFO), então uma entrada lançada
-- a R$ 0 continuava dando lucro de 100% mesmo depois de o usuário acertar o "Pago por grama".
-- Corrige (via corrigir_entrada, que também recalcula vendas/consumo que já saíram do lote) as entradas
-- com estoque que estavam no valor antigo ou em R$ 0. Entradas com outro preço (compras diferentes) ficam.
-- Entrada a prazo não é mexida (tem conta a pagar ligada): volta contada em "a_prazo".

create or replace function public.definir_custo_ref(p_produto uuid, p_custo bigint)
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
      perform corrigir_entrada(l.id, round(p_custo::numeric * l.quantidade_dg / 100)::bigint, null);
      v_corrigidas := v_corrigidas + 1;
    end loop;
  end if;

  -- Por último: corrigir_entrada recalcula a referência pelo lote (arredondado); vale o que o usuário digitou.
  update produtos set custo_ref_cents_por_grama = p_custo where id = p_produto;

  return jsonb_build_object('corrigidas', v_corrigidas, 'a_prazo', v_prazo);
end;
$$;
revoke execute on function public.definir_custo_ref(uuid, bigint) from public, anon;
grant execute on function public.definir_custo_ref(uuid, bigint) to authenticated;
