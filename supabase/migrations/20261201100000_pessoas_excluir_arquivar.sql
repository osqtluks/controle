-- Pessoas: excluir (some de tudo, volta pelo Histórico de exclusões) e arquivar ("dar um gelo").
-- Vendas, contas e entregas antigas continuam apontando para a pessoa: o passado não muda.

alter table public.pessoas add column excluida_em timestamptz;

alter table public.exclusoes drop constraint exclusoes_entidade_check;
alter table public.exclusoes add constraint exclusoes_entidade_check check (entidade in ('produto', 'venda', 'conta', 'pessoa'));

-- ── Excluir: esconde de todas as listas e guarda o registro para "Desfazer" ──
create function public.excluir_pessoa(p_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_p pessoas;
  v_aberto bigint;
  v_exclusao uuid;
begin
  select * into v_p from pessoas where id = p_id and owner_id = auth.uid() for update;
  if not found then raise exception 'pessoa não encontrada'; end if;
  if v_p.excluida_em is not null then raise exception 'essa pessoa já foi excluída'; end if;

  select coalesce(sum(restante_cents), 0) into v_aberto
  from contas_saldo where pessoa_id = p_id and owner_id = auth.uid() and cancelada_em is null and restante_cents > 0;
  if v_aberto > 0 then
    raise exception 'essa pessoa tem contas em aberto (R$ %); quite ou cancele antes de excluir',
      to_char(v_aberto / 100.0, 'FM999G999G990D00');
  end if;

  update pessoas set arquivada = true, excluida_em = now(), updated_at = now() where id = p_id;

  insert into exclusoes (owner_id, tipo, entidade, registro_id, nome, resumo)
  values (
    auth.uid(), 'lixeira', 'pessoa', p_id, v_p.nome,
    jsonb_build_object(
      'compras', (select count(*) from vendas where cliente_id = p_id and cancelada_em is null),
      'estava_arquivada', v_p.arquivada
    )
  )
  returning id into v_exclusao;
  return v_exclusao;
end;
$$;

-- ── Voltar a esse estado (mesma função de antes + pessoa) ──
create or replace function public.restaurar_exclusao(p_exclusao uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  e exclusoes;
  v_prod produtos;
begin
  select * into e from exclusoes where id = p_exclusao and owner_id = auth.uid();
  if not found then raise exception 'exclusão não encontrada'; end if;
  if e.restaurado_em is not null then raise exception 'isso já foi restaurado'; end if;

  if e.entidade = 'pessoa' then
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

-- Pessoa excluída não volta para a lista por um simples "desarquivar".
create function public.fn_pessoa_excluida_fica_arquivada()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.excluida_em is not null then new.arquivada := true; end if;
  return new;
end;
$$;
create trigger pessoa_excluida_fica_arquivada before update on public.pessoas
  for each row execute function public.fn_pessoa_excluida_fica_arquivada();

revoke execute on function public.excluir_pessoa(uuid) from public, anon;
grant execute on function public.excluir_pessoa(uuid) to authenticated;
revoke execute on function public.fn_pessoa_excluida_fica_arquivada() from public, anon, authenticated;
