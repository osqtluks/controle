-- Correção (achada pela bateria de testes): ao desfazer uma entrega, o crédito devolvido de um
-- pagamento em produto não guardava de qual venda veio. Se depois o pagamento em produto fosse
-- cancelado, esse crédito ficava sobrando. Agora o crédito devolvido leva o venda_id do pagamento.
create or replace function public.desfazer_entrega(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  e entregas;
  pg record;
begin
  select * into e from entregas where id = p_id and owner_id = auth.uid() for update;
  if not found then raise exception 'entrega não encontrada'; end if;
  if e.status <> 'feita' then raise exception 'essa entrega ainda não foi confirmada'; end if;
  if e.conta_id is not null then
    for pg in select * from pagamentos where conta_id = e.conta_id and estornado_em is null loop
      perform estornar_pagamento(pg.id);
      if pg.forma in ('credito', 'produto') then
        insert into entregador_creditos (owner_id, pessoa_id, valor_cents, motivo, pagamento_id, venda_id)
        values (e.owner_id, e.entregador_id, pg.valor_cents, 'devolvido: entrega desfeita', pg.id, pg.venda_id);
      end if;
    end loop;
    perform cancelar_conta(e.conta_id);
  end if;
  update entregas set status = 'pendente', feita_em = null, nota = null, custo_entregador_cents = 0, conta_id = null,
    proximo_aviso = now() + interval '10 minutes', updated_at = now()
  where id = p_id;
end;
$$;
