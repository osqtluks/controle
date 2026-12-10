with dono as (select id owner_id from auth.users),
v as (select * from vendas where owner_id in (select owner_id from dono)),
vi as (select i.* from venda_itens i join v on v.id = i.venda_id),
mv as (select venda_id, produto_id, sum(quantidade_dg) dg, sum(custo_cents) custo from movimentos_estoque
       where owner_id in (select owner_id from dono) and venda_id is not null group by 1, 2),
itens as (select venda_id, produto_id, sum(quantidade_dg) dg, sum(custo_cents) custo from vi group by 1, 2),
somas as (select venda_id, sum(subtotal_cents) sub, sum(total_cents) tot, sum(custo_cents) custo, sum(desconto_cents) desc_i, sum(coalesce(desconto_geral_cents,0)) dg_geral from vi group by 1),
checks as (
  select 'A lotes com custo 0' k, count(*)::text n, string_agg(distinct p.nome, ', ') ex from lotes_saldo s join produtos p on p.id = s.produto_id
    where s.owner_id in (select owner_id from dono) and s.custo_total_cents = 0
  union all
  select 'B lote com saldo negativo ou maior que entrou', count(*)::text, string_agg(p.nome, ', ') from lotes_saldo s join produtos p on p.id = s.produto_id
    where s.owner_id in (select owner_id from dono) and (s.restante_dg < 0 or s.restante_dg > s.quantidade_dg or s.restante_custo_cents < 0)
  union all
  select 'C estoque do produto ≠ soma dos lotes', count(*)::text, string_agg(pe.nome || ' ' || pe.estoque_dg || '≠' || coalesce(x.r,0), ', ') from produtos_estoque pe
    left join (select produto_id, sum(restante_dg) r from lotes_saldo group by 1) x on x.produto_id = pe.id
    where pe.owner_id in (select owner_id from dono) and pe.estoque_dg <> coalesce(x.r, 0)
  union all
  select 'D venda ativa (não brinde) com custo 0', count(*)::text, string_agg('#' || numero, ', ') from v
    where cancelada_em is null and not brinde and custo_cents = 0 and tipo <> 'pagamento_entrega' and exists (select 1 from vi where vi.venda_id = v.id)
  union all
  select 'E custo da venda ≠ soma dos itens', count(*)::text, string_agg('#' || numero || ' ' || v.custo_cents || '≠' || s.custo, ', ') from v join somas s on s.venda_id = v.id
    where v.custo_cents <> s.custo
  union all
  select 'F venda ativa: item ≠ o que saiu do estoque (gramas ou custo)', count(*)::text, string_agg('#' || v.numero, ', ') from v join itens i on i.venda_id = v.id
    left join mv m on m.venda_id = i.venda_id and m.produto_id = i.produto_id
    where v.cancelada_em is null and (coalesce(-m.dg, 0) <> i.dg or coalesce(-m.custo, 0) <> i.custo)
  union all
  select 'G venda cancelada que não devolveu o estoque', count(*)::text, string_agg('#' || v.numero, ', ') from v join mv m on m.venda_id = v.id
    where v.cancelada_em is not null and m.dg <> 0
  union all
  select 'H total da venda ≠ itens − desconto geral', count(*)::text, string_agg('#' || numero || ' ' || total_cents || '≠' || (s.tot - coalesce(v.desconto_geral_cents,0)), ', ') from v join somas s on s.venda_id = v.id
    where v.total_cents <> s.tot - coalesce(v.desconto_geral_cents,0) + coalesce(v.frete_cents,0)
  union all
  select 'H2 total da venda ≠ itens + frete', count(*)::text, string_agg('#' || numero, ', ') from v join somas s on s.venda_id = v.id
    where v.total_cents <> s.tot
  union all
  select 'I venda ativa vendida abaixo do custo (não brinde, não colaborador)', count(*)::text, string_agg('#' || numero || ' ' || total_cents || '<' || custo_cents, ', ') from v
    where cancelada_em is null and not brinde and tipo = 'normal' and total_cents - coalesce(frete_cents,0) < custo_cents
  union all
  select 'J brinde com valor', count(*)::text, string_agg('#' || numero, ', ') from v where brinde and total_cents <> 0
  union all
  select 'K saída de estoque sem venda/consumo', count(*)::text, null from movimentos_estoque m
    where m.owner_id in (select owner_id from dono) and m.tipo = 'saida' and m.venda_id is null
  union all
  select 'L movimento num lote de outro produto', count(*)::text, null from movimentos_estoque m join lotes l on l.id = m.lote_id
    where m.owner_id in (select owner_id from dono) and l.produto_id <> m.produto_id
  union all
  select 'M conta: total ≠ soma das parcelas', count(*)::text, string_agg('#' || c.numero, ', ') from contas c
    left join (select conta_id, sum(valor_cents) s from parcelas group by 1) p on p.conta_id = c.id
    where c.owner_id in (select owner_id from dono) and c.cancelada_em is null and c.valor_total_cents <> coalesce(p.s, 0)
  union all
  select 'N conta pagou mais que o total ou restante negativo', count(*)::text, string_agg('#' || numero, ', ') from contas_saldo
    where owner_id in (select owner_id from dono) and (restante_cents < 0 or pago_cents > valor_total_cents)
  union all
  select 'O fiado: valor da conta ≠ total da venda', count(*)::text, string_agg('#' || v.numero, ', ') from v join contas c on c.venda_id = v.id
    where v.cancelada_em is null and c.cancelada_em is null and c.tipo = 'receber' and c.valor_total_cents <> v.total_cents + coalesce(v.frete_cents,0)
  union all
  select 'P venda fiado ativa sem conta a receber', count(*)::text, string_agg('#' || v.numero, ', ') from v
    where v.cancelada_em is null and v.pagamento = 'fiado' and not exists (select 1 from contas c where c.venda_id = v.id and c.cancelada_em is null)
  union all
  select 'Q conta ativa de venda cancelada', count(*)::text, string_agg('#' || v.numero, ', ') from v join contas c on c.venda_id = v.id
    where v.cancelada_em is not null and c.cancelada_em is null
  union all
  select 'R consumo ativo com custo 0', count(*)::text, null from consumos where owner_id in (select owner_id from dono) and desfeito_em is null and custo_cents = 0
  union all
  select 'S entrega pendente de venda cancelada', count(*)::text, string_agg('#' || v.numero, ', ') from entregas e join v on v.id = e.venda_id
    where e.status = 'pendente' and v.cancelada_em is not null
  union all
  select 'T compra a prazo sem conta a pagar', count(*)::text, null from lotes l
    where l.owner_id in (select owner_id from dono) and l.pagamento = 'prazo' and not exists (select 1 from contas c where c.lote_id = l.id)
  union all
  select 'U item: total ≠ subtotal − desconto (+ acréscimo)', count(*)::text, null from vi where total_cents > subtotal_cents + 0 and desconto_cents > 0
  union all
  select 'V vendas ativas / canceladas / brindes', (select count(*) filter (where cancelada_em is null) || ' / ' || count(*) filter (where cancelada_em is not null) || ' / ' || count(*) filter (where brinde) from v), null
)
select * from checks order by k;
