-- Conta de NEGÓCIO (some no modo pânico) ou PESSOAL (fica). Tudo que já existe é do negócio,
-- e as que nascem de venda/compra também (padrão true). Mudar fica no histórico da conta.
alter table public.contas add column panico boolean not null default true;

alter table public.conta_eventos drop constraint conta_eventos_tipo_check;
alter table public.conta_eventos add constraint conta_eventos_tipo_check check (tipo in (
  'criada', 'pagamento', 'estorno', 'pagamento_reativado', 'remarcada', 'data_definida', 'cancelada', 'reativada', 'pessoa_trocada', 'editada',
  'valor_alterado', 'panico'));

create or replace function public.conta_panico(p_conta uuid, p_sim boolean)
returns void language plpgsql security definer set search_path = public as $$
declare c contas;
begin
  select * into c from contas where id = p_conta and owner_id = (select auth.uid()) for update;
  if not found then raise exception 'conta não encontrada'; end if;
  if c.panico = coalesce(p_sim, true) then return; end if;
  update contas set panico = coalesce(p_sim, true) where id = p_conta;
  insert into conta_eventos (owner_id, conta_id, tipo, dados) values (c.owner_id, p_conta, 'panico', jsonb_build_object('de', c.panico, 'para', coalesce(p_sim, true)));
end;
$$;
revoke execute on function public.conta_panico(uuid, boolean) from public, anon;
grant execute on function public.conta_panico(uuid, boolean) to authenticated;
