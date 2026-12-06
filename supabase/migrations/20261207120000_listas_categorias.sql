-- Categorias e Listas de produtos.
--  Categoria: uma por produto (continua sendo o texto produtos.categoria, que as promoções já usam);
--   a tabela guarda as categorias (inclusive vazias) e a ordem delas.
--  Lista: agrupamento livre; um produto pode estar em várias listas.
-- Usadas para organizar (arrastando), filtrar o Menu e a Nova venda.

create table public.produto_categorias (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (char_length(trim(nome)) between 1 and 60),
  ordem integer not null default 0,
  created_at timestamptz not null default now(),
  unique (owner_id, nome)
);
alter table public.produto_categorias enable row level security;
create policy dono on public.produto_categorias for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
grant select, insert, update, delete on public.produto_categorias to authenticated;

-- As categorias que já existem nos produtos viram registros.
insert into public.produto_categorias (owner_id, nome)
select distinct owner_id, trim(categoria) from public.produtos where nullif(trim(categoria), '') is not null
on conflict do nothing;

create table public.listas (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (char_length(trim(nome)) between 1 and 60),
  ordem integer not null default 0,
  excluida_em timestamptz,
  created_at timestamptz not null default now()
);
alter table public.listas enable row level security;
create policy dono on public.listas for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
grant select, insert, update on public.listas to authenticated;

create table public.lista_produtos (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lista_id uuid not null references public.listas(id) on delete cascade,
  produto_id uuid not null references public.produtos(id) on delete cascade,
  ordem integer not null default 0,
  primary key (lista_id, produto_id)
);
create index lista_produtos_produto_idx on public.lista_produtos (produto_id);
alter table public.lista_produtos enable row level security;
create policy dono on public.lista_produtos for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
grant select, insert, update, delete on public.lista_produtos to authenticated;
create trigger zz_checa_dono before insert or update on public.lista_produtos
  for each row execute function privado.checa_dono_refs('lista_id', 'listas', 'produto_id', 'produtos');

-- Renomear categoria: produtos e promoções que usam o nome acompanham (tudo junto).
create or replace function public.renomear_categoria(p_de text, p_para text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_para text := trim(coalesce(p_para, ''));
begin
  if v_uid is null then raise exception 'sem sessão'; end if;
  if char_length(v_para) not between 1 and 60 then raise exception 'nome da categoria: de 1 a 60 letras'; end if;
  if v_para = p_de then return; end if;
  if exists (select 1 from produto_categorias where owner_id = v_uid and nome = v_para) then
    -- juntar com uma que já existe
    delete from produto_categorias where owner_id = v_uid and nome = p_de;
  else
    update produto_categorias set nome = v_para where owner_id = v_uid and nome = p_de;
    if not found then insert into produto_categorias (owner_id, nome) values (v_uid, v_para); end if;
  end if;
  update produtos set categoria = v_para, updated_at = now() where owner_id = v_uid and categoria = p_de;
  update promocoes set alvo = jsonb_set(alvo, '{categorias}',
      (select coalesce(jsonb_agg(distinct case when x = p_de then v_para else x end), '[]'::jsonb)
       from jsonb_array_elements_text(alvo -> 'categorias') x))
  where owner_id = v_uid and alvo ->> 'tipo' = 'categorias' and alvo -> 'categorias' ? p_de;
end;
$$;
revoke execute on function public.renomear_categoria(text, text) from public, anon;
grant execute on function public.renomear_categoria(text, text) to authenticated;

-- ── Excluir (reversível, com registro em exclusoes) ──
alter table public.exclusoes drop constraint exclusoes_entidade_check;
alter table public.exclusoes add constraint exclusoes_entidade_check
  check (entidade in ('produto', 'venda', 'conta', 'pessoa', 'consumo', 'rascunho', 'lista', 'categoria'));

create or replace function public.excluir_lista(p_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare l listas; v_ex uuid;
begin
  select * into l from listas where id = p_id and owner_id = auth.uid() and excluida_em is null for update;
  if not found then raise exception 'lista não encontrada'; end if;
  update listas set excluida_em = now() where id = p_id;
  insert into exclusoes (owner_id, tipo, entidade, registro_id, nome, resumo)
  values (l.owner_id, 'lixeira', 'lista', p_id, l.nome,
    jsonb_build_object('produtos', (select count(*) from lista_produtos where lista_id = p_id)))
  returning id into v_ex;
  return v_ex;
end;
$$;

-- A categoria some e os produtos dela ficam sem categoria; Desfazer devolve tudo.
create or replace function public.excluir_categoria(p_nome text)
returns uuid language plpgsql security definer set search_path = public as $$
declare c produto_categorias; v_ids jsonb; v_ex uuid;
begin
  select * into c from produto_categorias where owner_id = auth.uid() and nome = p_nome;
  if not found then
    insert into produto_categorias (nome) values (p_nome) returning * into c;
  end if;
  select coalesce(jsonb_agg(id), '[]'::jsonb) into v_ids from produtos where owner_id = c.owner_id and categoria = p_nome;
  update produtos set categoria = null where owner_id = c.owner_id and categoria = p_nome;
  delete from produto_categorias where id = c.id;
  insert into exclusoes (owner_id, tipo, entidade, registro_id, nome, resumo)
  values (c.owner_id, 'lixeira', 'categoria', c.id, c.nome, jsonb_build_object('ordem', c.ordem, 'produtos', v_ids, 'qtd', jsonb_array_length(v_ids)))
  returning id into v_ex;
  return v_ex;
end;
$$;
revoke execute on function public.excluir_lista(uuid), public.excluir_categoria(text) from public, anon;
grant execute on function public.excluir_lista(uuid), public.excluir_categoria(text) to authenticated;

create or replace function public.restaurar_exclusao(p_exclusao uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  e exclusoes;
  v_prod produtos;
begin
  select * into e from exclusoes where id = p_exclusao and owner_id = auth.uid();
  if not found then raise exception 'exclusão não encontrada'; end if;
  if e.restaurado_em is not null then raise exception 'isso já foi restaurado'; end if;

  if e.entidade = 'lista' then
    update listas set excluida_em = null where id = e.registro_id and owner_id = auth.uid();
    if not found then raise exception 'lista não encontrada'; end if;
  elsif e.entidade = 'categoria' then
    insert into produto_categorias (id, owner_id, nome, ordem)
    values (e.registro_id, e.owner_id, e.nome, coalesce((e.resumo ->> 'ordem')::int, 0))
    on conflict do nothing;
    update produtos set categoria = e.nome
    where owner_id = e.owner_id and categoria is null
      and id in (select (x #>> '{}')::uuid from jsonb_array_elements(e.resumo -> 'produtos') x);
  elsif e.entidade = 'rascunho' then
    update rascunhos set excluido_em = null, updated_at = now() where id = e.registro_id and owner_id = auth.uid();
    if not found then raise exception 'rascunho não encontrado'; end if;
  elsif e.entidade = 'consumo' then
    perform refazer_consumo(e.registro_id);
  elsif e.entidade = 'pessoa' then
    update pessoas
    set excluida_em = null,
        arquivada = coalesce((e.resumo ->> 'estava_arquivada')::boolean, false),
        updated_at = now()
    where id = e.registro_id and owner_id = auth.uid();
    if not found then raise exception 'pessoa não encontrada'; end if;
  elsif e.tipo = 'cancelada' and e.entidade = 'conta' then
    perform reativar_conta(e.registro_id);
  elsif e.tipo = 'cancelada' then
    perform restaurar_venda_cancelada(e.registro_id);
  elsif e.tipo = 'lixeira' then
    if not exists (select 1 from produtos where id = e.registro_id) then
      raise exception 'este produto foi excluído de vez depois; restaure pela exclusão definitiva';
    end if;
    update produtos set arquivado = false where id = e.registro_id;
  else
    if exists (select 1 from produtos where id = e.registro_id) then raise exception 'o produto já existe'; end if;
    perform set_config('app.restaurando', 'on', true);
    v_prod := jsonb_populate_record(null::produtos, e.copia -> 'produto');
    v_prod.arquivado := false;
    if v_prod.fornecedor_id is not null and not exists (select 1 from pessoas where id = v_prod.fornecedor_id) then
      v_prod.fornecedor_id := null;
    end if;
    insert into produtos select v_prod.*;
    insert into lotes
    select (r).* from (select jsonb_populate_record(null::lotes, x) as r from jsonb_array_elements(e.copia -> 'lotes') x) s;
    update lotes set fornecedor_id = null
    where produto_id = e.registro_id and fornecedor_id is not null
      and not exists (select 1 from pessoas p where p.id = lotes.fornecedor_id);
    insert into movimentos_estoque
    select (r).* from (select jsonb_populate_record(null::movimentos_estoque, x) as r from jsonb_array_elements(e.copia -> 'movimentos') x) s;
    insert into historico (owner_id, tabela, registro_id, acao, antes, depois, em)
    select (x ->> 'owner_id')::uuid, x ->> 'tabela', (x ->> 'registro_id')::uuid, x ->> 'acao', x -> 'antes', x -> 'depois', (x ->> 'em')::timestamptz
    from jsonb_array_elements(e.copia -> 'historico') x;
    perform set_config('app.restaurando', 'off', true);
  end if;

  update exclusoes set restaurado_em = now() where id = e.id;
  return e.registro_id;
end;
$$;

