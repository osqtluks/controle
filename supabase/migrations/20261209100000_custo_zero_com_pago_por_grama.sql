-- Entradas lançadas com valor pago R$ 0 em produtos que JÁ tinham o "Pago por grama" preenchido antes de 06/12.
-- A regra "mudar o Pago por grama corrige as entradas" (20261206140000) só roda quando o valor é mudado; quem já
-- estava com o valor certo nunca foi corrigido, e a venda continuava dando lucro de 100% (Hash Nug, Hashish Melt).
-- Aplica o Pago por grama do produto a essas entradas (à vista, com estoque), recalculando as vendas que já saíram delas.

do $$
declare r record;
begin
  for r in
    select distinct p.id, p.owner_id, p.custo_ref_cents_por_grama as ref
    from lotes_saldo s join produtos p on p.id = s.produto_id
    where s.custo_total_cents = 0 and s.restante_dg > 0 and s.quantidade_dg > 0 and s.pagamento = 'avista'
      and coalesce(p.custo_ref_cents_por_grama, 0) > 0
  loop
    -- as funções conferem o dono por auth.uid(): roda "como" o dono do produto
    perform set_config('request.jwt.claims', json_build_object('sub', r.owner_id, 'role', 'authenticated')::text, true);
    perform public.definir_custo_ref(r.id, r.ref, null);
  end loop;
end $$;

-- Daqui pra frente, a Nova venda mostra um aviso quando o estoque que vai sair tem valor pago R$ 0.
