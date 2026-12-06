-- Rascunhos: tudo que é digitado fica guardado (no banco, protegido pela trava do aparelho; vale no PC e no celular).
--  tipo 'formulario': campos de uma tela (chave = 'f:<caminho>#<n>'); some sozinho quando o formulário é salvo.
--  tipo 'venda': Nova venda pela metade (chave = 'v:<uuid>'); dá para continuar, arquivar ou excluir (com Desfazer).
-- Arquivo: guarda coisas que saem das listas sem serem excluídas (produto sem estoque, cupom, conta quitada).

create table public.rascunhos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  chave text not null check (char_length(chave) between 1 and 300),
  tipo text not null default 'formulario' check (tipo in ('formulario', 'venda')),
  titulo text check (titulo is null or char_length(titulo) <= 200),
  resumo jsonb not null default '{}'::jsonb,
  dados jsonb not null check (octet_length(dados::text) <= 200000),
  arquivado_em timestamptz,
  excluido_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, chave)
);
create index rascunhos_owner_idx on public.rascunhos (owner_id, tipo, updated_at desc);
alter table public.rascunhos enable row level security;
create policy dono_ler on public.rascunhos for select to authenticated using (owner_id = (select auth.uid()));
create policy dono_criar on public.rascunhos for insert to authenticated with check (owner_id = (select auth.uid()));
create policy dono_mudar on public.rascunhos for update to authenticated
  using (owner_id = (select auth.uid()) and excluido_em is null) with check (owner_id = (select auth.uid()));
-- Só rascunho de formulário se apaga direto (já virou registro salvo). Venda pela metade: excluir_rascunho (com Desfazer).
create policy dono_apagar_form on public.rascunhos for delete to authenticated
  using (owner_id = (select auth.uid()) and tipo = 'formulario');
grant select, insert, update, delete on public.rascunhos to authenticated;

-- Excluir venda pela metade: vai para o Histórico de exclusões (Desfazer).
alter table public.exclusoes drop constraint exclusoes_entidade_check;
alter table public.exclusoes add constraint exclusoes_entidade_check
  check (entidade in ('produto', 'venda', 'conta', 'pessoa', 'consumo', 'rascunho'));

create or replace function public.excluir_rascunho(p_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  r rascunhos;
  v_exc uuid;
begin
  select * into r from rascunhos where id = p_id and owner_id = auth.uid() and excluido_em is null for update;
  if not found then raise exception 'rascunho não encontrado'; end if;
  update rascunhos set excluido_em = now() where id = p_id;
  insert into exclusoes (owner_id, tipo, entidade, registro_id, nome, resumo)
  values (r.owner_id, 'lixeira', 'rascunho', r.id, coalesce(r.titulo, 'Venda não concluída'), r.resumo)
  returning id into v_exc;
  return v_exc;
end;
$$;
revoke execute on function public.excluir_rascunho(uuid) from public, anon;
grant execute on function public.excluir_rascunho(uuid) to authenticated;

-- restaurar_exclusao: mesma de antes + rascunho.
create or replace function public.restaurar_exclusao(p_exclusao uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  e exclusoes;
  v_prod produtos;
begin
  select * into e from exclusoes where id = p_exclusao and owner_id = auth.uid();
  if not found then raise exception 'exclusão não encontrada'; end if;
  if e.restaurado_em is not null then raise exception 'isso já foi restaurado'; end if;

  if e.entidade = 'rascunho' then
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

-- ── Arquivo ──
create table public.arquivo (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  entidade text not null check (entidade in ('produto', 'cupom', 'conta')),
  registro_id uuid not null,
  nome text not null check (char_length(nome) <= 200),
  em timestamptz not null default now(),
  primary key (owner_id, entidade, registro_id)
);
alter table public.arquivo enable row level security;
create policy dono_ler on public.arquivo for select to authenticated using (owner_id = (select auth.uid()));
grant select on public.arquivo to authenticated;

-- Arquivar / tirar do Arquivo. Produto só sem estoque; conta só quitada ou cancelada (dinheiro em aberto não some da lista).
create or replace function public.arquivar(p_entidade text, p_id uuid, p_arquivar boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_nome text;
  v_estoque bigint;
  v_restante bigint;
  v_cancelada timestamptz;
begin
  if v_uid is null then raise exception 'sem sessão'; end if;
  if not p_arquivar then
    delete from arquivo where owner_id = v_uid and entidade = p_entidade and registro_id = p_id;
    return;
  end if;
  if p_entidade = 'produto' then
    select nome, estoque_dg into v_nome, v_estoque from produtos_estoque where id = p_id and owner_id = v_uid;
    if v_nome is null then raise exception 'produto não encontrado'; end if;
    if coalesce(v_estoque, 0) > 0 then raise exception 'só dá para arquivar produto sem estoque (dê baixa ou ajuste antes)'; end if;
  elsif p_entidade = 'cupom' then
    select codigo into v_nome from cupons where id = p_id and owner_id = v_uid;
    if v_nome is null then raise exception 'cupom não encontrado'; end if;
    update cupons set ativo = false, updated_at = now() where id = p_id;
  elsif p_entidade = 'conta' then
    select '#' || numero || ' ' || descricao, restante_cents, cancelada_em into v_nome, v_restante, v_cancelada
    from contas_saldo where id = p_id and owner_id = v_uid;
    if v_nome is null then raise exception 'conta não encontrada'; end if;
    if v_cancelada is null and v_restante > 0 then raise exception 'só dá para arquivar conta quitada ou cancelada'; end if;
  else
    raise exception 'não dá para arquivar isso';
  end if;
  insert into arquivo (owner_id, entidade, registro_id, nome) values (v_uid, p_entidade, p_id, left(v_nome, 200))
  on conflict (owner_id, entidade, registro_id) do update set em = now(), nome = excluded.nome;
end;
$$;
revoke execute on function public.arquivar(text, uuid, boolean) from public, anon;
grant execute on function public.arquivar(text, uuid, boolean) to authenticated;
