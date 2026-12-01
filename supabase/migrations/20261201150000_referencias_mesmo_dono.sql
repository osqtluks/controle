-- Segurança (revisão de 01/12, A1 e A3): as policies conferem só o owner_id da própria linha, e chave
-- estrangeira ignora RLS. Assim, quem soubesse o UUID de um registro de OUTRO usuário podia criar um lote no
-- produto dele, um lembrete com a pessoa dele, pagar entregador com a venda dele etc.
-- Agora toda referência entre tabelas com dono precisa apontar para um registro do MESMO dono
-- (vale para o app, para acesso direto à API e para as funções do banco).

create or replace function privado.checa_dono_refs()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  i integer := 0;
  col text;
  tab text;
  val text;
  dono uuid;
begin
  while i < tg_nargs loop
    col := tg_argv[i];
    tab := tg_argv[i + 1];
    i := i + 2;
    val := to_jsonb(new) ->> col;
    continue when val is null;
    -- Atualização que não mexeu nessa coluna nem no dono: nada a conferir.
    if tg_op = 'UPDATE' and (to_jsonb(old) ->> col) is not distinct from val and old.owner_id = new.owner_id then
      continue;
    end if;
    execute format('select owner_id from public.%I where id = $1', tab) into dono using val::uuid;
    if dono is distinct from new.owner_id then
      raise exception 'referência inválida (%.%)', tg_table_name, col using errcode = '42501';
    end if;
  end loop;
  return new;
end;
$$;
revoke execute on function privado.checa_dono_refs() from public, anon, authenticated;

-- Um gatilho por tabela, com todas as colunas que apontam para tabelas com dono.
do $$
declare
  r record;
begin
  for r in
    select c.conrelid::regclass::text as tabela,
           string_agg(quote_literal(a.attname) || ', ' || quote_literal(c.confrelid::regclass::text), ', ' order by a.attname) as args
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.connamespace = 'public'::regnamespace and array_length(c.conkey, 1) = 1
      and exists (select 1 from pg_attribute x where x.attrelid = c.confrelid and x.attname = 'owner_id' and not x.attisdropped)
      and exists (select 1 from pg_attribute x where x.attrelid = c.conrelid and x.attname = 'owner_id' and not x.attisdropped)
    group by c.conrelid
  loop
    execute format('drop trigger if exists zz_checa_dono on public.%I', r.tabela);
    execute format('create trigger zz_checa_dono before insert or update on public.%I for each row execute function privado.checa_dono_refs(%s)',
                   r.tabela, r.args);
  end loop;
end $$;

-- movimentos de estoque só nascem pelas funções do banco (entrada, venda, cancelamento); o app não insere direto.
revoke insert, update, delete on public.movimentos_estoque from authenticated;

-- A5: a mesma inscrição de aviso (aparelho) pode existir para mais de um usuário (ex.: duas contas no mesmo celular).
alter table public.push_inscricoes drop constraint if exists push_inscricoes_endpoint_key;
create unique index if not exists push_inscricoes_dono_endpoint_uq on public.push_inscricoes (owner_id, endpoint);

-- A4: fotos só como imagem e até 5 MB (o app já reduz antes de enviar).
update storage.buckets set file_size_limit = 5 * 1024 * 1024, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id in ('produtos', 'cultivo');
