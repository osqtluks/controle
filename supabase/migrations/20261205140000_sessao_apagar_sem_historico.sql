-- Apagando uma sessão de teste inteira: não registra "apagou" no histórico (a conta dona já não existe).
create or replace function public.fn_registrar_historico()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if current_setting('app.restaurando', true) = 'on' or current_setting('app.apagando_sessao', true) = 'on' then
    return coalesce(new, old);
  end if;
  if tg_op = 'INSERT' then
    insert into historico (owner_id, tabela, registro_id, acao, depois)
    values (new.owner_id, tg_table_name, new.id, 'criou', to_jsonb(new));
    return new;
  elsif tg_op = 'UPDATE' then
    if to_jsonb(new) - 'updated_at' is distinct from to_jsonb(old) - 'updated_at' then
      insert into historico (owner_id, tabela, registro_id, acao, antes, depois)
      values (new.owner_id, tg_table_name, new.id, 'alterou', to_jsonb(old), to_jsonb(new));
    end if;
    return new;
  else
    insert into historico (owner_id, tabela, registro_id, acao, antes)
    values (old.owner_id, tg_table_name, old.id, 'apagou', to_jsonb(old));
    return old;
  end if;
end;
$$;
