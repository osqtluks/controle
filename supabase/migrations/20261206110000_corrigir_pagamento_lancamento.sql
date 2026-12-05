-- "Corrigir" num clique, sem apagar o passado: estorna o registro antigo e cria o novo, na mesma transação.
-- Pagamento de conta: o estorno e o novo pagamento aparecem no histórico da conta.
-- Lançamento de finanças: o antigo fica estornado (aparece riscado) e o novo entra no lugar.

create or replace function public.corrigir_pagamento(p_id uuid, p_valor bigint, p_data date, p_forma text, p_obs text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  pg pagamentos;
begin
  select * into pg from pagamentos where id = p_id and owner_id = (select auth.uid()) for update;
  if not found then raise exception 'pagamento não encontrado'; end if;
  if pg.estornado_em is not null then raise exception 'esse pagamento já foi estornado'; end if;
  perform estornar_pagamento(p_id);
  return registrar_pagamento(pg.conta_id, p_valor, coalesce(p_data, pg.data), coalesce(p_forma, pg.forma), p_obs);
end;
$$;
revoke execute on function public.corrigir_pagamento(uuid, bigint, date, text, text) from public, anon;
grant execute on function public.corrigir_pagamento(uuid, bigint, date, text, text) to authenticated;

create or replace function public.fin_corrigir(p_id uuid, p jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  l fin_lancamentos;
  v uuid;
  v_tipo text := coalesce(p ->> 'tipo', '');
begin
  select * into l from fin_lancamentos where id = p_id and owner_id = (select auth.uid()) for update;
  if not found then raise exception 'lançamento não encontrado'; end if;
  if l.estornado_em is not null then raise exception 'esse lançamento já foi estornado'; end if;
  perform fin_estornar(p_id, true);
  insert into fin_lancamentos (owner_id, tipo, carteira_id, destino_id, categoria_id, valor_cents, data, descricao)
  values (l.owner_id, v_tipo, (p ->> 'carteira_id')::uuid,
          case when v_tipo = 'transferencia' then (p ->> 'destino_id')::uuid end,
          case when v_tipo <> 'transferencia' then nullif(p ->> 'categoria_id', '')::uuid end,
          (p ->> 'valor_cents')::bigint, (p ->> 'data')::date, nullif(trim(p ->> 'descricao'), ''))
  returning id into v;
  return v;
end;
$$;
revoke execute on function public.fin_corrigir(uuid, jsonb) from public, anon;
grant execute on function public.fin_corrigir(uuid, jsonb) to authenticated;
