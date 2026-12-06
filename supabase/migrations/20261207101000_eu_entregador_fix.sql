-- pessoa_eu: array || texto precisa do tipo explícito.
create or replace function public.pessoa_eu()
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v uuid;
begin
  if v_uid is null then raise exception 'sem sessão'; end if;
  select id into v from pessoas where owner_id = v_uid and sou_eu;
  if v is null then
    insert into pessoas (owner_id, nome, tipo, flags, sou_eu, observacoes)
    values (v_uid, 'Eu', 'fornecedor', array['entregador'], true, 'Você mesmo (entregas feitas por você: o frete fica todo com você).')
    returning id into v;
  else
    update pessoas set
      flags = case when 'entregador' = any (flags) then flags else array_append(flags, 'entregador'::text) end,
      arquivada = false, excluida_em = null
    where id = v and (not ('entregador' = any (flags)) or arquivada or excluida_em is not null);
  end if;
  return v;
end;
$$;
