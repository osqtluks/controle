-- Definir/trocar de quem é a conta depois de criada (ex.: ficou "Sem pessoa").
-- Conta de venda fiado: troca o cliente da venda junto (definir_cliente_venda faz os dois e registra).
-- Fica no histórico da conta (evento 'pessoa_trocada'); nada do passado é apagado.

create or replace function public.definir_pessoa_conta(p_conta uuid, p_pessoa uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := (select auth.uid());
  c contas;
begin
  select * into c from contas where id = p_conta and owner_id = v_uid for update;
  if not found then raise exception 'conta não encontrada'; end if;
  if p_pessoa is not null and not exists (select 1 from pessoas where id = p_pessoa and owner_id = v_uid) then
    raise exception 'pessoa não encontrada';
  end if;
  if c.pessoa_id is not distinct from p_pessoa then return; end if;

  if c.venda_id is not null then
    perform definir_cliente_venda(c.venda_id, p_pessoa);
    return;
  end if;

  update contas set pessoa_id = p_pessoa where id = p_conta;
  insert into conta_eventos (owner_id, conta_id, tipo, dados)
  values (v_uid, p_conta, 'pessoa_trocada', jsonb_build_object('de', c.pessoa_id, 'para', p_pessoa,
    'de_nome', (select nome from pessoas where id = c.pessoa_id), 'para_nome', (select nome from pessoas where id = p_pessoa)));
end;
$$;
revoke execute on function public.definir_pessoa_conta(uuid, uuid) from public, anon;
grant execute on function public.definir_pessoa_conta(uuid, uuid) to authenticated;
