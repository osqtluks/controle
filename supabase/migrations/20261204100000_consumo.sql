-- Consumo próprio: "usei X g do meu estoque". Sai dos lotes mais antigos (igual à venda), com o custo real,
-- mas NÃO é venda: fica fora de faturamento, lucro e desempenho. Desfazer devolve as gramas aos mesmos lotes
-- (movimento 'ajuste', só de acrescentar) e entra no Histórico de exclusões, de onde dá para refazer.

create table public.consumos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  produto_id uuid not null references public.produtos(id) on delete restrict,
  data date not null default (now() at time zone 'America/Sao_Paulo')::date,
  quantidade_dg integer not null check (quantidade_dg > 0),
  custo_cents bigint not null default 0,
  observacoes text check (char_length(observacoes) <= 500),
  desfeito_em timestamptz,
  created_at timestamptz not null default now()
);
create index consumos_owner_data_idx on public.consumos (owner_id, data desc, created_at desc);
create index consumos_produto_idx on public.consumos (produto_id);

alter table public.consumos enable row level security;
create policy dono on public.consumos for select to authenticated using (owner_id = (select auth.uid()));
grant select on public.consumos to authenticated; -- grava só pelas funções abaixo

alter table public.movimentos_estoque add column consumo_id uuid references public.consumos(id) on delete restrict;
create index movimentos_consumo_idx on public.movimentos_estoque (consumo_id) where consumo_id is not null;
alter table public.movimentos_estoque drop constraint movimentos_estoque_tipo_check;
alter table public.movimentos_estoque add constraint movimentos_estoque_tipo_check check (tipo in ('entrada', 'saida', 'ajuste', 'consumo'));

alter table public.exclusoes drop constraint exclusoes_entidade_check;
alter table public.exclusoes add constraint exclusoes_entidade_check check (entidade in ('produto', 'venda', 'conta', 'pessoa', 'consumo'));

-- Referências do mesmo dono (mesma regra das outras tabelas).
create trigger zz_checa_dono before insert or update on public.consumos
  for each row execute function privado.checa_dono_refs('produto_id', 'produtos');
drop trigger if exists zz_checa_dono on public.movimentos_estoque;
create trigger zz_checa_dono before insert or update on public.movimentos_estoque
  for each row execute function privado.checa_dono_refs('consumo_id', 'consumos', 'lote_id', 'lotes', 'produto_id', 'produtos', 'venda_id', 'vendas');

-- Produto com consumo registrado não some de vez (o consumo aponta para ele): fica na Lixeira.
create or replace function public.fn_produto_com_consumo()
returns trigger language plpgsql set search_path = public as $$
begin
  if exists (select 1 from consumos where produto_id = old.id) then
    raise exception 'este produto tem consumo registrado; deixe-o na Lixeira para manter o histórico';
  end if;
  return old;
end;
$$;
create trigger produto_com_consumo before delete on public.produtos
  for each row execute function public.fn_produto_com_consumo();
revoke execute on function public.fn_produto_com_consumo() from public, anon, authenticated;

-- ── Registrar consumo ──
create or replace function public.registrar_consumo(p_produto uuid, p_quantidade integer, p_data date default null, p_obs text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := (select auth.uid());
  v_nome text;
  v_tem integer;
  v_id uuid;
  v_falta integer;
  v_tira integer;
  v_custo bigint;
  v_total bigint := 0;
  l record;
begin
  select nome into v_nome from produtos where id = p_produto and owner_id = v_uid for update;
  if not found then raise exception 'produto não encontrado'; end if;
  if p_quantidade is null or p_quantidade <= 0 then raise exception 'quantidade inválida'; end if;
  if p_data is not null and p_data > (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'a data não pode ser no futuro';
  end if;
  select coalesce(sum(quantidade_dg), 0) into v_tem from movimentos_estoque where produto_id = p_produto;
  if v_tem < p_quantidade then
    raise exception 'estoque insuficiente de "%": tem só %', v_nome, fmt_gramas(v_tem);
  end if;

  insert into consumos (owner_id, produto_id, data, quantidade_dg, observacoes)
  values (v_uid, p_produto, coalesce(p_data, (now() at time zone 'America/Sao_Paulo')::date), p_quantidade, nullif(trim(p_obs), ''))
  returning id into v_id;

  v_falta := p_quantidade;
  for l in
    select id, restante_dg, restante_custo_cents from lotes_saldo
    where produto_id = p_produto and restante_dg > 0
    order by data_compra, created_at
  loop
    exit when v_falta = 0;
    v_tira := least(v_falta, l.restante_dg);
    v_custo := case when v_tira = l.restante_dg then l.restante_custo_cents
                    else round(l.restante_custo_cents::numeric * v_tira / l.restante_dg)::bigint end;
    insert into movimentos_estoque (owner_id, produto_id, lote_id, tipo, quantidade_dg, custo_cents, consumo_id, motivo)
    values (v_uid, p_produto, l.id, 'consumo', -v_tira, -v_custo, v_id, 'consumo');
    v_total := v_total + v_custo;
    v_falta := v_falta - v_tira;
  end loop;

  update consumos set custo_cents = v_total where id = v_id;
  return v_id;
end;
$$;

-- ── Desfazer (devolve aos mesmos lotes) ──
create or replace function public.desfazer_consumo(p_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := (select auth.uid());
  c consumos;
  v_exclusao uuid;
begin
  select * into c from consumos where id = p_id and owner_id = v_uid for update;
  if not found then raise exception 'consumo não encontrado'; end if;
  if c.desfeito_em is not null then raise exception 'este consumo já foi desfeito'; end if;

  insert into movimentos_estoque (owner_id, produto_id, lote_id, tipo, quantidade_dg, custo_cents, consumo_id, motivo)
  select owner_id, produto_id, lote_id, 'ajuste', -quantidade_dg, -custo_cents, consumo_id, 'consumo desfeito'
  from movimentos_estoque where consumo_id = p_id and tipo = 'consumo';

  update consumos set desfeito_em = now() where id = p_id;

  insert into exclusoes (owner_id, tipo, entidade, registro_id, nome, resumo)
  values (v_uid, 'cancelada', 'consumo', p_id,
          'Consumo · ' || (select nome from produtos where id = c.produto_id),
          jsonb_build_object('estoque_dg', c.quantidade_dg, 'total_cents', c.custo_cents))
  returning id into v_exclusao;
  return v_exclusao;
end;
$$;

-- Refazer um consumo desfeito: tira de novo dos mesmos lotes (se ainda tiverem).
create or replace function public.refazer_consumo(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  m record;
  v_tem integer;
begin
  if not exists (select 1 from consumos where id = p_id and owner_id = (select auth.uid()) and desfeito_em is not null) then
    raise exception 'consumo não está desfeito';
  end if;
  for m in select * from movimentos_estoque where consumo_id = p_id and tipo = 'consumo' loop
    select restante_dg into v_tem from lotes_saldo where id = m.lote_id;
    if v_tem < -m.quantidade_dg then
      raise exception 'não dá para refazer: o estoque desse lote já foi usado depois';
    end if;
    insert into movimentos_estoque (owner_id, produto_id, lote_id, tipo, quantidade_dg, custo_cents, consumo_id, motivo)
    values (m.owner_id, m.produto_id, m.lote_id, 'ajuste', m.quantidade_dg, m.custo_cents, p_id, 'consumo refeito');
  end loop;
  update consumos set desfeito_em = null where id = p_id;
  update exclusoes set restaurado_em = now()
  where registro_id = p_id and entidade = 'consumo' and restaurado_em is null;
end;
$$;

-- restaurar_exclusao: mesma de antes + consumo.
create or replace function public.restaurar_exclusao(p_exclusao uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  e exclusoes;
  v_prod produtos;
begin
  select * into e from exclusoes where id = p_exclusao and owner_id = auth.uid();
  if not found then raise exception 'exclusão não encontrada'; end if;
  if e.restaurado_em is not null then raise exception 'isso já foi restaurado'; end if;

  if e.entidade = 'consumo' then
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

revoke execute on function public.registrar_consumo(uuid, integer, date, text) from public, anon;
revoke execute on function public.desfazer_consumo(uuid) from public, anon;
revoke execute on function public.refazer_consumo(uuid) from public, anon;
grant execute on function public.registrar_consumo(uuid, integer, date, text) to authenticated;
grant execute on function public.desfazer_consumo(uuid) to authenticated;
grant execute on function public.refazer_consumo(uuid) to authenticated;
