-- Finanças pessoais: carteiras, categorias (com orçamento mensal) e lançamentos.
-- Lançamento não se apaga nem se edita: estorna (estornado_em) e dá para reativar.

create table public.fin_carteiras (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (char_length(trim(nome)) between 1 and 60),
  tipo text not null default 'banco' check (tipo in ('banco', 'dinheiro', 'cartao', 'poupanca', 'outro')),
  saldo_inicial_cents bigint not null default 0,
  arquivada boolean not null default false,
  ordem integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.fin_carteiras enable row level security;
create policy dono on public.fin_carteiras for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
grant select, insert, update on public.fin_carteiras to authenticated;
create trigger fin_carteiras_historico after insert or update or delete on public.fin_carteiras
  for each row execute function public.fn_registrar_historico();

create table public.fin_categorias (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (char_length(trim(nome)) between 1 and 60),
  tipo text not null check (tipo in ('entrada', 'saida')),
  emoji text check (emoji is null or char_length(emoji) <= 8),
  orcamento_cents bigint check (orcamento_cents is null or orcamento_cents > 0),
  arquivada boolean not null default false,
  created_at timestamptz not null default now(),
  unique (owner_id, tipo, nome)
);
alter table public.fin_categorias enable row level security;
create policy dono on public.fin_categorias for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
grant select, insert, update on public.fin_categorias to authenticated;

create table public.fin_lancamentos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('entrada', 'saida', 'transferencia')),
  carteira_id uuid not null references public.fin_carteiras(id) on delete restrict,
  destino_id uuid references public.fin_carteiras(id) on delete restrict,
  categoria_id uuid references public.fin_categorias(id) on delete set null,
  valor_cents bigint not null check (valor_cents > 0),
  data date not null,
  descricao text check (descricao is null or char_length(descricao) <= 200),
  estornado_em timestamptz,
  created_at timestamptz not null default now(),
  check ((tipo = 'transferencia') = (destino_id is not null)),
  check (destino_id is null or destino_id <> carteira_id)
);
create index fin_lancamentos_owner_data_idx on public.fin_lancamentos (owner_id, data desc);
alter table public.fin_lancamentos enable row level security;
create policy dono_ler on public.fin_lancamentos for select to authenticated using (owner_id = (select auth.uid()));
create policy dono_criar on public.fin_lancamentos for insert to authenticated with check (owner_id = (select auth.uid()));
grant select, insert on public.fin_lancamentos to authenticated;

-- Estornar / reativar (único "update" permitido: marca de estorno).
create or replace function public.fin_estornar(p_id uuid, p_estornar boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  update fin_lancamentos set estornado_em = case when p_estornar then now() end
  where id = p_id and owner_id = auth.uid() and (estornado_em is null) = p_estornar;
  if not found then raise exception 'lançamento não encontrado ou já %', case when p_estornar then 'estornado' else 'ativo' end; end if;
  insert into historico (owner_id, tabela, registro_id, acao, depois)
  values (auth.uid(), 'fin_lancamentos', p_id, 'alterou', jsonb_build_object('estornado', p_estornar));
end;
$$;
revoke execute on function public.fin_estornar(uuid, boolean) from public, anon;
grant execute on function public.fin_estornar(uuid, boolean) to authenticated;
