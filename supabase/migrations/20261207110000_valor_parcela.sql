-- Mudar o valor de uma parcela (renegociou) e o total da conta, sem apagar o passado:
-- cada mudança vira evento 'valor_alterado' com o de/para. O vencimento original continua imutável.
-- Nunca abaixo do que já foi pago naquela parcela.

alter table public.conta_eventos drop constraint conta_eventos_tipo_check;
alter table public.conta_eventos add constraint conta_eventos_tipo_check check (tipo in (
  'criada', 'pagamento', 'estorno', 'pagamento_reativado', 'remarcada', 'data_definida', 'cancelada', 'reativada', 'pessoa_trocada', 'editada',
  'valor_alterado'));

-- Valor da parcela só muda pelas funções abaixo (que deixam o evento).
create or replace function public.fn_parcela_protege()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.valor_cents <> old.valor_cents and current_setting('app.mudando_valor', true) is distinct from 'on' then
    raise exception 'valor da parcela não muda (use Remarcar)';
  end if;
  if old.vencimento_original is not null and new.vencimento_original is distinct from old.vencimento_original then
    raise exception 'o vencimento original não muda; use remarcar';
  end if;
  return new;
end;
$$;

-- Aplica novos valores nas parcelas de uma conta (mapa parcela_id → valor) e acerta o total.
create or replace function public.conta_aplicar_valores(p_conta uuid, p_novos jsonb, p_motivo text)
returns void language plpgsql security definer set search_path = public as $$
declare
  c contas;
  ps record;
  v_novo bigint;
  v_lista jsonb := '[]'::jsonb;
  v_total bigint;
begin
  select * into c from contas where id = p_conta and owner_id = auth.uid() for update;
  if not found then raise exception 'conta não encontrada'; end if;
  if c.cancelada_em is not null then raise exception 'conta cancelada'; end if;
  perform set_config('app.mudando_valor', 'on', true);
  for ps in select * from parcelas_saldo where conta_id = p_conta order by numero loop
    v_novo := (p_novos ->> ps.id::text)::bigint;
    continue when v_novo is null or v_novo = ps.valor_cents;
    if v_novo <= 0 then raise exception 'a %ª parcela tem que ter valor', ps.numero; end if;
    if v_novo < ps.pago_cents then
      raise exception 'a %ª parcela já tem R$ % pago: não dá para ficar menor que isso', ps.numero,
        replace(to_char(ps.pago_cents / 100.0, 'FM999999990.00'), '.', ',');
    end if;
    update parcelas set valor_cents = v_novo where id = ps.id;
    v_lista := v_lista || jsonb_build_object('parcela', ps.numero, 'de', ps.valor_cents, 'para', v_novo);
  end loop;
  perform set_config('app.mudando_valor', 'off', true);
  if jsonb_array_length(v_lista) = 0 then return; end if;
  select sum(valor_cents) into v_total from parcelas where conta_id = p_conta;
  update contas set valor_total_cents = v_total where id = p_conta;
  insert into conta_eventos (owner_id, conta_id, tipo, dados)
  values (c.owner_id, p_conta, 'valor_alterado', jsonb_build_object(
    'parcelas', v_lista, 'total_de', c.valor_total_cents, 'total_para', v_total, 'motivo', nullif(trim(coalesce(p_motivo, '')), '')));
end;
$$;
revoke execute on function public.conta_aplicar_valores(uuid, jsonb, text) from public, anon, authenticated;

-- Uma parcela.
create or replace function public.mudar_valor_parcela(p_parcela uuid, p_valor bigint, p_motivo text)
returns uuid language plpgsql security definer set search_path = public as $$
declare pa parcelas;
begin
  select * into pa from parcelas where id = p_parcela and owner_id = auth.uid();
  if not found then raise exception 'parcela não encontrada'; end if;
  perform conta_aplicar_valores(pa.conta_id, jsonb_build_object(p_parcela::text, p_valor), p_motivo);
  return pa.conta_id;
end;
$$;

-- Total da conta: o que falta (novo total − já pago) é redividido entre as parcelas em aberto
-- (centavos na primeira); se tudo já foi pago e o total sobe, a diferença vai para a última.
create or replace function public.mudar_total_conta(p_conta uuid, p_total bigint, p_motivo text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_pago bigint;
  v_abertas uuid[];
  v_pagos bigint[];
  v_n integer;
  v_falta bigint;
  v_base bigint;
  v_sobra bigint;
  v_novos jsonb := '{}'::jsonb;
  i integer;
  v_ultima parcelas_saldo;
begin
  if not exists (select 1 from contas where id = p_conta and owner_id = auth.uid()) then raise exception 'conta não encontrada'; end if;
  if p_total is null or p_total <= 0 then raise exception 'total inválido'; end if;
  select coalesce(sum(pago_cents), 0) into v_pago from parcelas_saldo where conta_id = p_conta;
  select array_agg(id order by numero), array_agg(pago_cents order by numero) into v_abertas, v_pagos
  from parcelas_saldo where conta_id = p_conta and restante_cents > 0;
  v_n := coalesce(array_length(v_abertas, 1), 0);
  if v_n = 0 then
    if p_total < v_pago then raise exception 'já foi pago mais que isso'; end if;
    select * into v_ultima from parcelas_saldo where conta_id = p_conta order by numero desc limit 1;
    v_novos := jsonb_build_object(v_ultima.id::text, v_ultima.valor_cents + (p_total - v_pago));
  else
    v_falta := p_total - v_pago;
    if v_falta < v_n then
      raise exception 'o total não pode ser menor que o já pago (R$ %)', replace(to_char(v_pago / 100.0, 'FM999999990.00'), '.', ',');
    end if;
    -- O que já foi pago numa parcela aberta continua nela; o que falta é dividido igual.
    v_base := v_falta / v_n;
    v_sobra := v_falta - v_base * v_n;
    for i in 1..v_n loop
      v_novos := v_novos || jsonb_build_object(v_abertas[i]::text, v_pagos[i] + v_base + case when i = 1 then v_sobra else 0 end);
    end loop;
  end if;
  perform conta_aplicar_valores(p_conta, v_novos, p_motivo);
end;
$$;

revoke execute on function public.mudar_valor_parcela(uuid, bigint, text), public.mudar_total_conta(uuid, bigint, text) from public, anon;
grant execute on function public.mudar_valor_parcela(uuid, bigint, text), public.mudar_total_conta(uuid, bigint, text) to authenticated;
