-- Conta editável (sem apagar o passado): descrição, observações e a DATA DO NEGÓCIO
-- (dívida registrada depois: "o fiado foi há 14 dias"). Cada mudança vira evento 'editada' no histórico.
-- Idade da dívida = desde a data do negócio (ou desde quando foi registrada, se não tiver).

alter table public.contas add column data_negocio date;

alter table public.conta_eventos drop constraint conta_eventos_tipo_check;
alter table public.conta_eventos add constraint conta_eventos_tipo_check check (tipo in (
  'criada', 'pagamento', 'estorno', 'pagamento_reativado', 'remarcada', 'data_definida', 'cancelada', 'reativada', 'pessoa_trocada', 'editada'));

create or replace function public.criar_conta(p jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v uuid;
  v_total bigint;
  x jsonb;
  i integer := 0;
begin
  if v_uid is null then raise exception 'sessão expirada'; end if;
  if p ->> 'tipo' not in ('receber', 'pagar') then raise exception 'tipo inválido'; end if;
  if p ->> 'modo' not in ('fixas', 'livre') then raise exception 'modo inválido'; end if;
  if jsonb_array_length(coalesce(p -> 'parcelas', '[]')) = 0 then raise exception 'sem parcelas'; end if;
  if p ->> 'pessoa_id' is not null and not exists (select 1 from pessoas where id = (p ->> 'pessoa_id')::uuid and owner_id = v_uid) then
    raise exception 'pessoa não encontrada';
  end if;
  if nullif(p ->> 'data_negocio', '')::date > (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'a data do negócio não pode ser no futuro';
  end if;
  select sum((e ->> 'valor_cents')::bigint) into v_total from jsonb_array_elements(p -> 'parcelas') e;
  if v_total is null or v_total <= 0 then raise exception 'valor inválido'; end if;

  insert into contas (owner_id, tipo, pessoa_id, descricao, origem, modo, valor_total_cents, observacoes, data_negocio)
  values (v_uid, p ->> 'tipo', nullif(p ->> 'pessoa_id', '')::uuid, p ->> 'descricao', 'manual', p ->> 'modo', v_total, nullif(p ->> 'observacoes', ''),
          nullif(p ->> 'data_negocio', '')::date)
  returning id into v;

  for x in select * from jsonb_array_elements(p -> 'parcelas') loop
    i := i + 1;
    if (x ->> 'valor_cents')::bigint <= 0 then raise exception 'parcela % com valor inválido', i; end if;
    insert into parcelas (owner_id, conta_id, numero, valor_cents, vencimento_original, vencimento_atual)
    values (v_uid, v, i, (x ->> 'valor_cents')::bigint, nullif(x ->> 'vencimento', '')::date, nullif(x ->> 'vencimento', '')::date);
  end loop;

  insert into conta_eventos (owner_id, conta_id, tipo, dados)
  values (v_uid, v, 'criada', jsonb_build_object('valor', v_total, 'parcelas', i, 'modo', p ->> 'modo', 'origem', 'manual'));
  return v;
end;
$$;

create or replace function public.editar_conta(p_conta uuid, p_descricao text, p_observacoes text, p_data_negocio date)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := (select auth.uid());
  c contas;
  v_desc text := trim(coalesce(p_descricao, ''));
  v_obs text := nullif(trim(coalesce(p_observacoes, '')), '');
  d jsonb := '{}'::jsonb;
begin
  select * into c from contas where id = p_conta and owner_id = v_uid for update;
  if not found then raise exception 'conta não encontrada'; end if;
  if char_length(v_desc) not between 1 and 200 then raise exception 'descrição: de 1 a 200 letras'; end if;
  if p_data_negocio > (now() at time zone 'America/Sao_Paulo')::date then raise exception 'a data do negócio não pode ser no futuro'; end if;

  if v_desc is distinct from c.descricao then d := d || jsonb_build_object('descricao', jsonb_build_array(c.descricao, v_desc)); end if;
  if v_obs is distinct from c.observacoes then d := d || jsonb_build_object('observacoes', jsonb_build_array(c.observacoes, v_obs)); end if;
  if p_data_negocio is distinct from c.data_negocio then d := d || jsonb_build_object('data_negocio', jsonb_build_array(c.data_negocio, p_data_negocio)); end if;
  if d = '{}'::jsonb then return; end if;

  update contas set descricao = v_desc, observacoes = v_obs, data_negocio = p_data_negocio where id = p_conta;
  insert into conta_eventos (owner_id, conta_id, tipo, dados) values (v_uid, p_conta, 'editada', d);
end;
$$;
revoke execute on function public.editar_conta(uuid, text, text, date) from public, anon;
grant execute on function public.editar_conta(uuid, text, text, date) to authenticated;
