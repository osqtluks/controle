-- Custo zero nunca passa calado (09/12/2026): quem vende sempre pagou alguma coisa. Uma entrada com valor pago R$ 0
-- só existe marcada como "Produção própria". Trava no banco: nenhuma tela, ação ou função consegue gravar diferente.

alter table public.lotes add column producao_propria boolean not null default false;
alter table public.lotes add constraint lotes_custo_positivo
  check (custo_total_cents > 0 or producao_propria);

-- "Pago por grama" do produto: vazio (não sei) ou maior que zero. Zero vinha de engano e virava custo zero.
update public.produtos set custo_ref_cents_por_grama = null where custo_ref_cents_por_grama = 0;
alter table public.produtos add constraint produtos_custo_ref_positivo
  check (custo_ref_cents_por_grama is null or custo_ref_cents_por_grama > 0);
