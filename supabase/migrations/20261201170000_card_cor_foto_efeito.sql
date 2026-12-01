-- Menu: cor do card (sólida "#rrggbb" ou degradê "#rrggbb,#rrggbb"), foto saltada para fora do card e efeito animado.
alter table public.produtos
  add column menu_cor text check (menu_cor ~ '^#[0-9a-f]{6}(,#[0-9a-f]{6})?$'),
  add column menu_foto_destaque boolean not null default false,
  add column menu_efeito text not null default 'nenhum' check (menu_efeito in ('nenhum', 'espectral'));

-- A visão usa p.*: recriar para incluir as colunas novas (mesma definição de antes).
drop view public.produtos_estoque;
create view public.produtos_estoque with (security_invoker = true) as
select
  p.*,
  coalesce(s.estoque_dg, 0)::integer as estoque_dg,
  coalesce(s.custo_estoque_cents, 0)::bigint as custo_estoque_cents,
  s.ultima_entrada,
  (select min(cs.proximo_vencimento) from public.contas_saldo cs
     join public.lotes l on l.id = cs.lote_id
   where l.produto_id = p.id and cs.cancelada_em is null and cs.restante_cents > 0) as proximo_vencimento
from public.produtos p
left join lateral (
  select sum(ls.restante_dg) as estoque_dg, sum(ls.restante_custo_cents) as custo_estoque_cents, max(ls.data_compra) as ultima_entrada
  from public.lotes_saldo ls where ls.produto_id = p.id
) s on true;
grant select on public.produtos_estoque to authenticated;
