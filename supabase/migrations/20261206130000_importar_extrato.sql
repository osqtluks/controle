-- Importar extrato (Nubank CSV) para Finanças, com abatimento opcional em conta (Pix de cliente).
-- fin_importados: cada linha do banco já importada (não importa duas vezes; desfazer estorna tudo).
-- fin_regras_import: o que o sistema aprendeu (nome no banco → pessoa / categoria), para sugerir da próxima vez.

create table public.fin_importados (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lote uuid not null,
  origem text not null default 'nubank' check (origem in ('nubank')),
  identificador text not null check (char_length(identificador) between 1 and 300),
  data date not null,
  valor_cents bigint not null check (valor_cents <> 0),
  descricao text check (descricao is null or char_length(descricao) <= 500),
  lancamento_id uuid references public.fin_lancamentos(id) on delete set null,
  pagamento_id uuid references public.pagamentos(id) on delete set null,
  pessoa_id uuid references public.pessoas(id) on delete set null,
  desfeito_em timestamptz,
  created_at timestamptz not null default now()
);
create unique index fin_importados_unico on public.fin_importados (owner_id, identificador) where desfeito_em is null;
create index fin_importados_lote_idx on public.fin_importados (owner_id, lote);
alter table public.fin_importados enable row level security;
create policy dono_ler on public.fin_importados for select to authenticated using (owner_id = (select auth.uid()));
grant select on public.fin_importados to authenticated;
create trigger zz_checa_dono before insert or update on public.fin_importados
  for each row execute function privado.checa_dono_refs('lancamento_id', 'fin_lancamentos', 'pagamento_id', 'pagamentos', 'pessoa_id', 'pessoas');

create table public.fin_regras_import (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  chave text not null check (char_length(chave) between 1 and 200),
  pessoa_id uuid references public.pessoas(id) on delete set null,
  categoria_id uuid references public.fin_categorias(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (owner_id, chave)
);
alter table public.fin_regras_import enable row level security;
create policy dono_ler on public.fin_regras_import for select to authenticated using (owner_id = (select auth.uid()));
grant select on public.fin_regras_import to authenticated;
create trigger zz_checa_dono before insert or update on public.fin_regras_import
  for each row execute function privado.checa_dono_refs('pessoa_id', 'pessoas', 'categoria_id', 'fin_categorias');

-- p = { carteira_id, linhas: [{ identificador, data, valor_cents (±), descricao, chave, lancar, categoria_id, pessoa_id, conta_id }] }
-- Retorna { lote, importadas, repetidas }. Tudo ou nada.
create or replace function public.importar_extrato(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := (select auth.uid());
  v_lote uuid := gen_random_uuid();
  v_cart uuid := nullif(p ->> 'carteira_id', '')::uuid;
  l jsonb;
  v_valor bigint;
  v_lan uuid;
  v_pag uuid;
  v_cat uuid;
  v_pes uuid;
  v_conta contas;
  v_desc text;
  n_ok integer := 0;
  n_rep integer := 0;
begin
  if v_uid is null then raise exception 'sem sessão'; end if;
  if v_cart is not null and not exists (select 1 from fin_carteiras where id = v_cart and owner_id = v_uid) then
    raise exception 'carteira não encontrada';
  end if;
  if jsonb_array_length(coalesce(p -> 'linhas', '[]'::jsonb)) > 2000 then raise exception 'arquivo grande demais (máx. 2000 linhas por vez)'; end if;

  for l in select * from jsonb_array_elements(coalesce(p -> 'linhas', '[]'::jsonb)) loop
    if exists (select 1 from fin_importados where owner_id = v_uid and identificador = l ->> 'identificador' and desfeito_em is null) then
      n_rep := n_rep + 1;
      continue;
    end if;
    v_valor := (l ->> 'valor_cents')::bigint;
    if v_valor is null or v_valor = 0 then raise exception 'valor inválido no extrato'; end if;
    v_desc := left(nullif(trim(l ->> 'descricao'), ''), 500);
    v_cat := nullif(l ->> 'categoria_id', '')::uuid;
    v_pes := nullif(l ->> 'pessoa_id', '')::uuid;
    if v_cat is not null and not exists (select 1 from fin_categorias where id = v_cat and owner_id = v_uid
                                         and tipo = case when v_valor > 0 then 'entrada' else 'saida' end) then
      raise exception 'categoria não serve para %', left(v_desc, 60);
    end if;
    if v_pes is not null and not exists (select 1 from pessoas where id = v_pes and owner_id = v_uid) then
      raise exception 'pessoa não encontrada';
    end if;

    v_lan := null;
    if coalesce((l ->> 'lancar')::boolean, true) then
      if v_cart is null then raise exception 'escolha a carteira para lançar'; end if;
      insert into fin_lancamentos (owner_id, tipo, carteira_id, categoria_id, valor_cents, data, descricao)
      values (v_uid, case when v_valor > 0 then 'entrada' else 'saida' end, v_cart, v_cat, abs(v_valor),
              (l ->> 'data')::date, left(coalesce(v_desc, 'extrato'), 200))
      returning id into v_lan;
    end if;

    v_pag := null;
    if nullif(l ->> 'conta_id', '') is not null then
      select * into v_conta from contas where id = (l ->> 'conta_id')::uuid and owner_id = v_uid;
      if not found then raise exception 'conta não encontrada'; end if;
      if (v_valor > 0) <> (v_conta.tipo = 'receber') then
        raise exception '%: dinheiro que entrou só abate conta a receber (e o que saiu, conta a pagar)', left(v_desc, 60);
      end if;
      begin
        v_pag := registrar_pagamento(v_conta.id, abs(v_valor), (l ->> 'data')::date, 'pix', left('extrato Nubank' || coalesce(': ' || v_desc, ''), 200));
      exception when others then
        raise exception '%: %', left(v_desc, 60), sqlerrm;
      end;
      v_pes := coalesce(v_pes, v_conta.pessoa_id);
    end if;

    if v_lan is null and v_pag is null then continue; end if; -- nada a fazer (ignorada)

    insert into fin_importados (owner_id, lote, identificador, data, valor_cents, descricao, lancamento_id, pagamento_id, pessoa_id)
    values (v_uid, v_lote, l ->> 'identificador', (l ->> 'data')::date, v_valor, v_desc, v_lan, v_pag, v_pes);
    n_ok := n_ok + 1;

    -- aprende: da próxima vez, esse nome já vem com a pessoa e a categoria
    if nullif(trim(l ->> 'chave'), '') is not null and (v_pes is not null or v_cat is not null) then
      insert into fin_regras_import (owner_id, chave, pessoa_id, categoria_id)
      values (v_uid, left(trim(l ->> 'chave'), 200), v_pes, v_cat)
      on conflict (owner_id, chave) do update
        set pessoa_id = coalesce(excluded.pessoa_id, fin_regras_import.pessoa_id),
            categoria_id = coalesce(excluded.categoria_id, fin_regras_import.categoria_id),
            updated_at = now();
    end if;
  end loop;
  return jsonb_build_object('lote', v_lote, 'importadas', n_ok, 'repetidas', n_rep);
end;
$$;
revoke execute on function public.importar_extrato(jsonb) from public, anon;
grant execute on function public.importar_extrato(jsonb) to authenticated;

-- Desfaz uma importação inteira: estorna os lançamentos e os pagamentos (as linhas podem ser importadas de novo).
create or replace function public.desfazer_importacao(p_lote uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := (select auth.uid());
  r fin_importados;
  n integer := 0;
begin
  for r in select * from fin_importados where owner_id = v_uid and lote = p_lote and desfeito_em is null for update loop
    if r.lancamento_id is not null and exists (select 1 from fin_lancamentos where id = r.lancamento_id and estornado_em is null) then
      perform fin_estornar(r.lancamento_id, true);
    end if;
    if r.pagamento_id is not null and exists (select 1 from pagamentos where id = r.pagamento_id and estornado_em is null) then
      perform estornar_pagamento(r.pagamento_id);
    end if;
    update fin_importados set desfeito_em = now() where id = r.id;
    n := n + 1;
  end loop;
  if n = 0 then raise exception 'importação não encontrada ou já desfeita'; end if;
  return n;
end;
$$;
revoke execute on function public.desfazer_importacao(uuid) from public, anon;
grant execute on function public.desfazer_importacao(uuid) to authenticated;
