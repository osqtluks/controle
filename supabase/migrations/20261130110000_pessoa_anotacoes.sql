-- Anotações livres sobre a convivência com a pessoa ("me deu um presente", "me ajudou com X").
-- Entram no "Tudo que rolou" do card da pessoa junto com vendas, entregas, contas e estoque.
create table public.pessoa_anotacoes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  pessoa_id uuid not null references public.pessoas(id) on delete cascade,
  tipo text not null default 'anotacao' check (tipo in ('anotacao', 'presente', 'favor', 'contato', 'problema')),
  texto text not null check (char_length(trim(texto)) between 1 and 1000),
  em timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index pessoa_anotacoes_pessoa_idx on public.pessoa_anotacoes (pessoa_id, em desc);
alter table public.pessoa_anotacoes enable row level security;
create policy dono on public.pessoa_anotacoes for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
grant select, insert, delete on public.pessoa_anotacoes to authenticated;
