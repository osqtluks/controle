-- Entregas e retiradas: cada venda pode ter retirada ou entrega (com entregador e frete).
-- Confirmar a entrega registra nota, horário e o custo do entregador, que vira conta a pagar
-- (origem 'entrega'). Pagar o entregador: dinheiro ou produto (custo + margem); o que sobra vira crédito.
-- Marcações de pessoa: colaborador (compra a custo + 5%) e entregador (recebe em produto a custo + 10%).
-- Avisos push de 10 em 10 minutos enquanto a entrega/retirada estiver pendente (pg_cron + pg_net).
-- Só ACRESCENTA: a versão publicada continua funcionando durante o deploy.

-- ───────── pessoas: marcações ─────────
alter table public.pessoas
  add column flags text[] not null default '{}' check (flags <@ array['colaborador', 'entregador']::text[]),
  add column margem_colaborador_bps integer check (margem_colaborador_bps between 0 and 10000),
  add column margem_entregador_bps integer check (margem_entregador_bps between 0 and 10000);

-- ───────── vendas: tipo, margem especial e frete ─────────
alter table public.vendas
  add column tipo text not null default 'normal' check (tipo in ('normal', 'colaborador', 'pagamento_entrega')),
  add column margem_bps integer check (margem_bps between 0 and 10000),
  add column frete_cents bigint not null default 0 check (frete_cents >= 0);

-- ───────── contas: origem entrega; pagamentos em produto/crédito ─────────
alter table public.contas drop constraint contas_origem_check;
alter table public.contas add constraint contas_origem_check check (origem in ('manual', 'venda', 'compra', 'entrega'));
alter table public.pagamentos drop constraint pagamentos_forma_check;
alter table public.pagamentos add constraint pagamentos_forma_check
  check (forma in ('pix', 'dinheiro', 'cartao', 'transferencia', 'outro', 'produto', 'credito'));
alter table public.pagamentos add column venda_id uuid references public.vendas(id) on delete set null;

-- ───────── entregas ─────────
create table public.entregas (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  venda_id uuid not null unique references public.vendas(id) on delete cascade,
  modo text not null check (modo in ('retirada', 'entrega')),
  entregador_id uuid references public.pessoas(id) on delete set null,
  status text not null default 'pendente' check (status in ('pendente', 'feita')),
  feita_em timestamptz,
  nota smallint check (nota between 1 and 5),
  detalhes text check (detalhes is null or char_length(detalhes) <= 1000),
  custo_entregador_cents bigint not null default 0 check (custo_entregador_cents >= 0),
  conta_id uuid references public.contas(id) on delete set null,
  proximo_aviso timestamptz,
  avisos integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index entregas_pendentes_idx on public.entregas (owner_id, status, proximo_aviso);
create index entregas_entregador_idx on public.entregas (entregador_id);
alter table public.entregas enable row level security;
create policy dono on public.entregas for select to authenticated using (owner_id = (select auth.uid()));
grant select on public.entregas to authenticated;
create trigger entregas_historico after insert or update or delete on public.entregas
  for each row execute function public.fn_registrar_historico();

-- Crédito do entregador (só acrescenta: + sobra de pagamento, − uso).
create table public.entregador_creditos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  pessoa_id uuid not null references public.pessoas(id) on delete cascade,
  valor_cents bigint not null check (valor_cents <> 0),
  motivo text not null,
  venda_id uuid references public.vendas(id) on delete set null,
  pagamento_id uuid references public.pagamentos(id) on delete set null,
  em timestamptz not null default now()
);
create index entregador_creditos_pessoa_idx on public.entregador_creditos (pessoa_id);
alter table public.entregador_creditos enable row level security;
create policy dono on public.entregador_creditos for select to authenticated using (owner_id = (select auth.uid()));
grant select on public.entregador_creditos to authenticated;

-- Quanto devo e quanto de crédito cada entregador tem.
create view public.entregadores_saldo with (security_invoker = true) as
select
  p.id as pessoa_id,
  p.nome,
  coalesce((select sum(cs.restante_cents) from public.contas_saldo cs
            where cs.pessoa_id = p.id and cs.tipo = 'pagar' and cs.origem = 'entrega' and cs.cancelada_em is null), 0)::bigint as devendo_cents,
  coalesce((select sum(ec.valor_cents) from public.entregador_creditos ec where ec.pessoa_id = p.id), 0)::bigint as credito_cents,
  (select count(*) from public.entregas e where e.entregador_id = p.id and e.status = 'feita')::integer as entregas_feitas,
  (select round(avg(e.nota), 1) from public.entregas e where e.entregador_id = p.id and e.nota is not null) as nota_media
from public.pessoas p
where 'entregador' = any (p.flags);
grant select on public.entregadores_saldo to authenticated;

-- ───────── pagar entregador ─────────
-- Abate das contas de entrega mais antigas; o que sobrar vira crédito.
create or replace function public.pagar_entregador(p_entregador uuid, p_valor bigint, p_data date, p_forma text, p_venda uuid, p_obs text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_resto bigint := p_valor;
  c record;
  x bigint;
  v_pag uuid;
  v_abatido bigint := 0;
begin
  if not exists (select 1 from pessoas where id = p_entregador and owner_id = auth.uid()) then
    raise exception 'entregador não encontrado';
  end if;
  if p_valor is null or p_valor <= 0 then raise exception 'valor inválido'; end if;
  for c in
    select id, restante_cents from contas_saldo
    where pessoa_id = p_entregador and tipo = 'pagar' and origem = 'entrega' and cancelada_em is null and restante_cents > 0
    order by created_at
  loop
    exit when v_resto = 0;
    x := least(v_resto, c.restante_cents);
    v_pag := registrar_pagamento(c.id, x, p_data, p_forma, p_obs);
    update pagamentos set venda_id = p_venda where id = v_pag;
    v_resto := v_resto - x;
    v_abatido := v_abatido + x;
  end loop;
  if v_resto > 0 then
    insert into entregador_creditos (owner_id, pessoa_id, valor_cents, motivo, venda_id)
    values (auth.uid(), p_entregador, v_resto, coalesce(nullif(p_obs, ''), 'sobra de pagamento'), p_venda);
  end if;
  return jsonb_build_object('abatido', v_abatido, 'credito', v_resto);
end;
$$;

-- Usa o crédito do entregador numa conta de entrega nova.
create or replace function public.usar_credito_entregador(p_conta uuid)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  c contas_saldo;
  v_cred bigint;
  x bigint;
  v_pag uuid;
begin
  select * into c from contas_saldo where id = p_conta and owner_id = auth.uid();
  if not found then raise exception 'conta não encontrada'; end if;
  select coalesce(sum(valor_cents), 0) into v_cred from entregador_creditos where pessoa_id = c.pessoa_id;
  x := least(v_cred, c.restante_cents);
  if x <= 0 then return 0; end if;
  v_pag := registrar_pagamento(p_conta, x, current_date, 'credito', 'crédito do entregador');
  insert into entregador_creditos (owner_id, pessoa_id, valor_cents, motivo, pagamento_id)
  values (c.owner_id, c.pessoa_id, -x, 'usado na ' || c.descricao, v_pag);
  return x;
end;
$$;

-- ───────── registrar venda: preço especial, frete e entrega ─────────
-- p.tipo = normal | colaborador | pagamento_entrega
-- p.entrega = { modo: retirada|entrega, entregador_id, frete_cents }
create or replace function public.registrar_venda(p jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v uuid;
  vv vendas;
  v_tipo text := coalesce(nullif(p ->> 'tipo', ''), 'normal');
  v_bps integer;
  v_cli pessoas;
  v_modo text := nullif(p -> 'entrega' ->> 'modo', '');
  v_entregador uuid := nullif(p -> 'entrega' ->> 'entregador_id', '')::uuid;
  v_frete bigint := coalesce((p -> 'entrega' ->> 'frete_cents')::bigint, 0);
begin
  if v_tipo not in ('normal', 'colaborador', 'pagamento_entrega') then raise exception 'tipo de venda inválido'; end if;
  if v_modo is not null and v_modo not in ('retirada', 'entrega') then raise exception 'escolha retirada ou entrega'; end if;
  if v_frete < 0 then raise exception 'frete inválido'; end if;
  if v_modo is distinct from 'entrega' then v_frete := 0; v_entregador := null; end if;
  if v_entregador is not null and not exists (
    select 1 from pessoas where id = v_entregador and owner_id = auth.uid() and 'entregador' = any (flags)) then
    raise exception 'escolha um entregador (pessoa marcada como Entregador)';
  end if;

  if v_tipo <> 'normal' then
    select * into v_cli from pessoas where id = nullif(p ->> 'cliente_id', '')::uuid and owner_id = auth.uid();
    if not found then raise exception 'escolha a pessoa'; end if;
    if v_tipo = 'colaborador' and not ('colaborador' = any (v_cli.flags)) then raise exception '% não está marcado como Colaborador', v_cli.nome; end if;
    if v_tipo = 'pagamento_entrega' then
      if not ('entregador' = any (v_cli.flags)) then raise exception '% não está marcado como Entregador', v_cli.nome; end if;
      if p ->> 'pagamento' <> 'pago' then raise exception 'pagamento em produto não pode ser fiado'; end if;
      v_modo := null; v_frete := 0;
    end if;
    if coalesce(p -> 'desconto_geral' ->> 'tipo', 'none') <> 'none' then raise exception 'preço especial não leva desconto'; end if;
    v_bps := case v_tipo when 'colaborador' then coalesce(v_cli.margem_colaborador_bps, 500)
                         else coalesce(v_cli.margem_entregador_bps, 1000) end;
  end if;

  v := registrar_venda_base(p);

  if v_tipo <> 'normal' then
    -- Preço = custo real (FIFO, já calculado pela base) + margem.
    update venda_itens set
      total_cents = round(custo_cents * (10000 + v_bps) / 10000.0)::bigint,
      subtotal_cents = round(custo_cents * (10000 + v_bps) / 10000.0)::bigint,
      preco_lista_cents_por_grama = round(round(custo_cents * (10000 + v_bps) / 10000.0) * 10.0 / quantidade_dg)::bigint,
      desconto_cents = 0, desconto_tipo = 'none', desconto_valor = 0, desconto_geral_cents = 0, faixa = v_tipo
    where venda_id = v;
    update vendas set
      subtotal_cents = s.tot, desconto_cents = 0, desconto_geral_cents = 0, total_cents = s.tot,
      tipo = v_tipo, margem_bps = v_bps
    from (select sum(total_cents) tot from venda_itens where venda_id = v) s
    where id = v;
  end if;

  if nullif(p ->> 'desconto_motivo', '') is not null then
    update vendas set desconto_geral_motivo = left(p ->> 'desconto_motivo', 120) where id = v and desconto_geral_tipo <> 'none';
  end if;
  if v_frete > 0 then update vendas set frete_cents = v_frete where id = v; end if;

  select * into vv from vendas where id = v;
  if vv.pagamento = 'fiado' and vv.total_cents + vv.frete_cents > 0 then
    perform criar_conta_simples(vv.owner_id, 'receber', vv.cliente_id, 'Venda #' || vv.numero, 'venda', v, null,
                                vv.total_cents + vv.frete_cents, vv.vencimento);
  end if;

  if v_modo is not null then
    insert into entregas (owner_id, venda_id, modo, entregador_id, proximo_aviso)
    values (vv.owner_id, v, v_modo, v_entregador, now() + interval '10 minutes');
  end if;

  if v_tipo = 'pagamento_entrega' then
    perform pagar_entregador(vv.cliente_id, vv.total_cents, current_date, 'produto', v, 'pago em produto (venda #' || vv.numero || ')');
  end if;
  return v;
end;
$$;

-- ───────── mudar retirada/entrega depois ─────────
-- p = { modo: retirada|entrega|nenhuma, entregador_id, frete_cents }
create or replace function public.definir_entrega(p_venda uuid, p jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  vv vendas;
  e entregas;
  v_modo text := coalesce(nullif(p ->> 'modo', ''), 'nenhuma');
  v_entregador uuid := nullif(p ->> 'entregador_id', '')::uuid;
  v_frete bigint := coalesce((p ->> 'frete_cents')::bigint, 0);
begin
  select * into vv from vendas where id = p_venda and owner_id = auth.uid();
  if not found then raise exception 'venda não encontrada'; end if;
  if vv.cancelada_em is not null then raise exception 'venda cancelada'; end if;
  if vv.tipo = 'pagamento_entrega' or vv.brinde then
    if v_modo = 'nenhuma' then return; end if;
  end if;
  if v_modo not in ('retirada', 'entrega', 'nenhuma') then raise exception 'escolha retirada ou entrega'; end if;
  if v_modo <> 'entrega' then v_frete := 0; v_entregador := null; end if;
  if v_frete < 0 then raise exception 'frete inválido'; end if;
  if v_entregador is not null and not exists (
    select 1 from pessoas where id = v_entregador and owner_id = auth.uid() and 'entregador' = any (flags)) then
    raise exception 'escolha um entregador (pessoa marcada como Entregador)';
  end if;
  if v_frete <> vv.frete_cents and vv.pagamento = 'fiado' then
    raise exception 'venda fiado: o frete já está na conta a receber (R$ %). Ajuste pela conta.',
      replace(to_char(vv.frete_cents / 100.0, 'FM999999990.00'), '.', ',');
  end if;

  select * into e from entregas where venda_id = p_venda;
  if found and e.status = 'feita' then
    if e.modo is distinct from v_modo or e.entregador_id is distinct from v_entregador then
      raise exception 'entrega já confirmada: desfaça a confirmação para mudar';
    end if;
  end if;

  update vendas set frete_cents = v_frete where id = p_venda and frete_cents <> v_frete;
  if v_modo = 'nenhuma' then
    delete from entregas where venda_id = p_venda and status = 'pendente';
  elsif e.id is null then
    insert into entregas (owner_id, venda_id, modo, entregador_id, proximo_aviso)
    values (vv.owner_id, p_venda, v_modo, v_entregador, now() + interval '10 minutes');
  else
    update entregas set modo = v_modo, entregador_id = v_entregador, updated_at = now() where id = e.id;
  end if;
end;
$$;

-- ───────── confirmar / desfazer ─────────
-- p = { feita_em, nota, detalhes, custo_cents, pago (bool), forma, frete_cents }
create or replace function public.confirmar_entrega(p_id uuid, p jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  e entregas;
  vv vendas;
  v_conta uuid;
  v_custo bigint := coalesce((p ->> 'custo_cents')::bigint, 0);
  v_quando timestamptz := coalesce(nullif(p ->> 'feita_em', '')::timestamptz, now());
  v_nota smallint := nullif(p ->> 'nota', '')::smallint;
begin
  select * into e from entregas where id = p_id and owner_id = auth.uid() for update;
  if not found then raise exception 'entrega não encontrada'; end if;
  if e.status = 'feita' then raise exception 'essa entrega já foi confirmada'; end if;
  select * into vv from vendas where id = e.venda_id;
  if v_custo < 0 then raise exception 'valor do entregador inválido'; end if;
  if e.modo = 'retirada' then v_custo := 0; end if;
  if v_custo > 0 and e.entregador_id is null then raise exception 'escolha quem entregou'; end if;

  if p ? 'frete_cents' and e.modo = 'entrega' then
    perform definir_entrega(e.venda_id, jsonb_build_object('modo', e.modo, 'entregador_id', e.entregador_id, 'frete_cents', p ->> 'frete_cents'));
  end if;

  if v_custo > 0 then
    v_conta := criar_conta_simples(e.owner_id, 'pagar', e.entregador_id, 'Entrega da venda #' || vv.numero, 'entrega',
                                   null, null, v_custo, (v_quando at time zone 'America/Sao_Paulo')::date);
    if coalesce((p ->> 'pago')::boolean, false) then
      perform registrar_pagamento(v_conta, v_custo, (v_quando at time zone 'America/Sao_Paulo')::date,
                                  coalesce(nullif(p ->> 'forma', ''), 'pix'), 'pago na entrega');
    else
      perform usar_credito_entregador(v_conta);
    end if;
  end if;

  update entregas set
    status = 'feita', feita_em = v_quando, nota = v_nota, detalhes = nullif(trim(p ->> 'detalhes'), ''),
    custo_entregador_cents = v_custo, conta_id = v_conta, proximo_aviso = null, updated_at = now()
  where id = p_id;
end;
$$;

-- Volta para pendente: estorna o que foi pago nessa entrega (crédito/produto voltam como crédito) e cancela a conta.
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
        insert into entregador_creditos (owner_id, pessoa_id, valor_cents, motivo, pagamento_id)
        values (e.owner_id, e.entregador_id, pg.valor_cents, 'devolvido: entrega desfeita', pg.id);
      end if;
    end loop;
    perform cancelar_conta(e.conta_id);
  end if;
  update entregas set status = 'pendente', feita_em = null, nota = null, custo_entregador_cents = 0, conta_id = null,
    proximo_aviso = now() + interval '10 minutes', updated_at = now()
  where id = p_id;
end;
$$;

create or replace function public.adiar_aviso_entrega(p_id uuid, p_minutos integer)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_minutos is null or p_minutos < 1 or p_minutos > 1440 then raise exception 'tempo inválido'; end if;
  update entregas set proximo_aviso = now() + make_interval(mins => p_minutos)
  where id = p_id and owner_id = auth.uid() and status = 'pendente';
end;
$$;

-- ───────── cancelar/reativar venda: pagamento em produto ─────────
create or replace function public.cancelar_venda(p_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_ex uuid;
  vv vendas;
  pg record;
  v_cred bigint;
begin
  select * into vv from vendas where id = p_id and owner_id = auth.uid();
  v_ex := cancelar_venda_base(p_id);
  update contas set cancelada_em = now() where venda_id = p_id and cancelada_em is null;
  insert into conta_eventos (owner_id, conta_id, tipo, dados)
  select owner_id, id, 'cancelada', '{"motivo":"venda cancelada"}'::jsonb from contas where venda_id = p_id;

  if vv.tipo = 'pagamento_entrega' then
    -- O pagamento em produto deixa de valer: estorna o que abateu e tira o crédito que tinha gerado.
    for pg in select id from pagamentos where venda_id = p_id and estornado_em is null loop
      perform estornar_pagamento(pg.id);
    end loop;
    select coalesce(sum(valor_cents), 0) into v_cred from entregador_creditos where venda_id = p_id;
    if v_cred <> 0 then
      insert into entregador_creditos (owner_id, pessoa_id, valor_cents, motivo, venda_id)
      values (vv.owner_id, vv.cliente_id, -v_cred, 'pagamento em produto cancelado', p_id);
    end if;
  end if;
  return v_ex;
end;
$$;

create or replace function public.restaurar_venda_cancelada(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare vv vendas;
begin
  perform restaurar_venda_cancelada_base(p_id);
  update contas set cancelada_em = null where venda_id = p_id and cancelada_em is not null;
  insert into conta_eventos (owner_id, conta_id, tipo, dados)
  select owner_id, id, 'reativada', '{"motivo":"venda reativada"}'::jsonb from contas where venda_id = p_id;
  select * into vv from vendas where id = p_id;
  if vv.tipo = 'pagamento_entrega' then
    perform pagar_entregador(vv.cliente_id, vv.total_cents, current_date, 'produto', p_id, 'pago em produto (venda #' || vv.numero || ', reativada)');
  end if;
end;
$$;

-- Funções internas: o app não chama direto.
revoke execute on function public.usar_credito_entregador(uuid) from public, anon, authenticated;
revoke execute on function public.pagar_entregador(uuid, bigint, date, text, uuid, text) from public, anon;
grant execute on function public.pagar_entregador(uuid, bigint, date, text, uuid, text) to authenticated;
revoke execute on function public.definir_entrega(uuid, jsonb), public.confirmar_entrega(uuid, jsonb),
  public.desfazer_entrega(uuid), public.adiar_aviso_entrega(uuid, integer) from public, anon;
grant execute on function public.definir_entrega(uuid, jsonb), public.confirmar_entrega(uuid, jsonb),
  public.desfazer_entrega(uuid), public.adiar_aviso_entrega(uuid, integer) to authenticated;

-- ───────── push ─────────
create table public.push_inscricoes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  aparelho text,
  created_at timestamptz not null default now()
);
alter table public.push_inscricoes enable row level security;
create policy dono on public.push_inscricoes for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
grant select, insert, delete on public.push_inscricoes to authenticated;

-- Segredos fora da API (só o dono do banco lê). Valores inseridos à parte, nunca no git.
create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;
create table privado.segredos (nome text primary key, valor text not null);
revoke all on privado.segredos from public, anon, authenticated;

-- Chamado pelo disparador (Vercel) com o segredo do cron: devolve os avisos vencidos e já reagenda +10 min.
create or replace function public.push_pendentes(p_segredo text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_envios jsonb;
begin
  if p_segredo is null or p_segredo is distinct from (select valor from privado.segredos where nome = 'push_cron') then
    raise exception 'negado';
  end if;
  with vencidas as (
    update entregas e set proximo_aviso = now() + interval '10 minutes', avisos = e.avisos + 1
    from vendas v
    where v.id = e.venda_id and e.status = 'pendente' and e.proximo_aviso <= now() and v.cancelada_em is null
    returning e.id, e.owner_id, e.modo, e.avisos, e.created_at, v.numero, v.cliente_id, e.entregador_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth,
    'titulo', case when x.modo = 'retirada' then '🔔 Retirada pendente · Venda #' || x.numero
                   else '🛵 Entrega pendente · Venda #' || x.numero end,
    'corpo', case when x.modo = 'retirada'
                  then coalesce(c.nome, 'O cliente') || ' já retirou? Esperando há ' || floor(extract(epoch from now() - x.created_at) / 60) || ' min.'
                  else 'Entrega para ' || coalesce(c.nome, 'o cliente') || coalesce(' com ' || en.nome, '') || ' já foi feita? Há '
                       || floor(extract(epoch from now() - x.created_at) / 60) || ' min.' end,
    'url', '/entregas?pendente=' || x.id,
    'tag', 'entrega-' || x.id)), '[]'::jsonb)
  into v_envios
  from vencidas x
  join push_inscricoes s on s.owner_id = x.owner_id
  left join pessoas c on c.id = x.cliente_id
  left join pessoas en on en.id = x.entregador_id;

  return jsonb_build_object(
    'vapid', jsonb_build_object(
      'publica', (select valor from privado.segredos where nome = 'vapid_publica'),
      'privada', (select valor from privado.segredos where nome = 'vapid_privada'),
      'assunto', 'mailto:controle@example.invalid'),
    'envios', v_envios);
end;
$$;

create or replace function public.push_remover(p_segredo text, p_endpoint text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_segredo is null or p_segredo is distinct from (select valor from privado.segredos where nome = 'push_cron') then
    raise exception 'negado';
  end if;
  delete from push_inscricoes where endpoint = p_endpoint;
end;
$$;
revoke execute on function public.push_pendentes(text), public.push_remover(text, text) from public;
grant execute on function public.push_pendentes(text), public.push_remover(text, text) to anon, authenticated;

-- Agendador: a cada minuto, se tiver aviso vencido, chama o disparador.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
select cron.schedule('avisos-entregas', '* * * * *', $cron$
  select net.http_post(
    url := 'https://controle-phi-three.vercel.app/api/push/disparar',
    headers := jsonb_build_object('content-type', 'application/json',
                                  'x-segredo', (select valor from privado.segredos where nome = 'push_cron')),
    body := '{}'::jsonb)
  where exists (select 1 from public.entregas e join public.vendas v on v.id = e.venda_id
                where e.status = 'pendente' and e.proximo_aviso <= now() and v.cancelada_em is null)
    and exists (select 1 from privado.segredos where nome = 'push_cron')
$cron$);
