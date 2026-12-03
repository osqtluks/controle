-- Definir/trocar para quem foi a venda depois de registrada (esqueceu de escolher na hora).
-- A dívida (venda fiado) vai junto para a pessoa certa, com evento no histórico da conta.
-- Colaborador e pagamento ao entregador não trocam: o preço foi calculado para aquela pessoa.

alter table public.conta_eventos drop constraint conta_eventos_tipo_check;
alter table public.conta_eventos add constraint conta_eventos_tipo_check check (tipo in (
  'criada', 'pagamento', 'estorno', 'pagamento_reativado', 'remarcada', 'data_definida', 'cancelada', 'reativada', 'pessoa_trocada'));

create or replace function public.definir_cliente_venda(p_venda uuid, p_cliente uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := (select auth.uid());
  vv vendas;
  c record;
begin
  select * into vv from vendas where id = p_venda and owner_id = v_uid for update;
  if not found then raise exception 'venda não encontrada'; end if;
  if vv.tipo <> 'normal' then
    raise exception 'venda de colaborador ou pagamento ao entregador não troca de pessoa (o preço foi calculado para ela)';
  end if;
  if p_cliente is not null and not exists (select 1 from pessoas where id = p_cliente and owner_id = v_uid) then
    raise exception 'pessoa não encontrada';
  end if;
  if vv.cliente_id is not distinct from p_cliente then return; end if;

  update vendas set cliente_id = p_cliente where id = p_venda;
  insert into historico (owner_id, tabela, registro_id, acao, antes, depois)
  values (v_uid, 'vendas', p_venda, 'update', jsonb_build_object('cliente_id', vv.cliente_id), jsonb_build_object('cliente_id', p_cliente));

  for c in select id, pessoa_id from contas where venda_id = p_venda and owner_id = v_uid loop
    update contas set pessoa_id = p_cliente where id = c.id;
    insert into conta_eventos (owner_id, conta_id, tipo, dados)
    values (v_uid, c.id, 'pessoa_trocada', jsonb_build_object('de', c.pessoa_id, 'para', p_cliente,
      'de_nome', (select nome from pessoas where id = c.pessoa_id), 'para_nome', (select nome from pessoas where id = p_cliente)));
  end loop;
end;
$$;
revoke execute on function public.definir_cliente_venda(uuid, uuid) from public, anon;
grant execute on function public.definir_cliente_venda(uuid, uuid) to authenticated;
