-- Regras de venda configuráveis e promoções automáticas (no estilo dos descontos do Shopify).

-- ── Regras gerais (Ajustes › Regras de venda) ──
alter table public.preferencias add column regras jsonb not null default '{}'::jsonb;
alter table public.preferencias add constraint preferencias_regras_validas check (
  jsonb_typeof(regras) = 'object'
  and (not regras ? 'brindeNaCompra' or (jsonb_typeof(regras -> 'brindeNaCompra') = 'number' and (regras ->> 'brindeNaCompra')::numeric between 0 and 31))
  and (not regras ? 'diasIndicadoAtivo' or (jsonb_typeof(regras -> 'diasIndicadoAtivo') = 'number' and (regras ->> 'diasIndicadoAtivo')::numeric between 1 and 365))
  and (not regras ? 'margemColaboradorBps' or (jsonb_typeof(regras -> 'margemColaboradorBps') = 'number' and (regras ->> 'margemColaboradorBps')::numeric between 0 and 10000))
  and (not regras ? 'margemEntregadorBps' or (jsonb_typeof(regras -> 'margemEntregadorBps') = 'number' and (regras ->> 'margemEntregadorBps')::numeric between 0 and 10000))
  and (not regras ? 'bonusPosicaoBps' or (jsonb_typeof(regras -> 'bonusPosicaoBps') = 'array' and jsonb_array_length(regras -> 'bonusPosicaoBps') = 3))
  and (not regras ? 'bonusSemanaBps' or (jsonb_typeof(regras -> 'bonusSemanaBps') = 'array' and jsonb_array_length(regras -> 'bonusSemanaBps') = 4))
);

-- ── Promoções ──
create table public.promocoes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (char_length(trim(nome)) between 1 and 60),
  ativa boolean not null default true,
  classe text not null check (classe in ('produtos', 'pedido', 'frete')),
  valor jsonb not null check (jsonb_typeof(valor) = 'object' and valor ->> 'tipo' in ('percent', 'fixo', 'porGrama', 'leveGanhe', 'freteGratis')),
  alvo jsonb not null default '{"tipo":"todos"}' check (jsonb_typeof(alvo) = 'object' and alvo ->> 'tipo' in ('todos', 'produtos', 'categorias')),
  minimo jsonb not null default '{"tipo":"nenhum"}' check (jsonb_typeof(minimo) = 'object' and minimo ->> 'tipo' in ('nenhum', 'gramas', 'valor')),
  clientes jsonb not null default '{"tipo":"todos"}' check (jsonb_typeof(clientes) = 'object' and clientes ->> 'tipo' in ('todos', 'pessoas', 'novos', 'sumidos', 'nCompraMes', 'marcacao')),
  inicio date,
  fim date,
  dias smallint[] not null default '{}' check (dias <@ array[0,1,2,3,4,5,6]::smallint[]),
  hora_de time,
  hora_ate time,
  limite_total integer check (limite_total > 0),
  limite_por_cliente integer check (limite_por_cliente > 0),
  combina jsonb not null default '{"produtos":false,"pedido":false,"frete":true}' check (jsonb_typeof(combina) = 'object'),
  prioridade integer not null default 10 check (prioridade between 0 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (fim is null or inicio is null or fim >= inicio),
  check ((hora_de is null) = (hora_ate is null)),
  check ((classe = 'frete') = (valor ->> 'tipo' = 'freteGratis'))
);
create index promocoes_owner_idx on public.promocoes (owner_id, ativa);
alter table public.promocoes enable row level security;
create policy dono on public.promocoes for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
grant select, insert, update, delete on public.promocoes to authenticated;

-- Qual promoção cada venda usou (só acrescenta; quem grava é a função de venda).
create table public.venda_promocoes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  venda_id uuid not null references public.vendas(id) on delete cascade,
  promocao_id uuid references public.promocoes(id) on delete set null,
  nome text not null,
  desconto_cents bigint not null check (desconto_cents >= 0),
  frete_gratis boolean not null default false,
  unique (venda_id, promocao_id)
);
create index venda_promocoes_promo_idx on public.venda_promocoes (promocao_id);
alter table public.venda_promocoes enable row level security;
create policy dono_le on public.venda_promocoes for select to authenticated using (owner_id = (select auth.uid()));
grant select on public.venda_promocoes to authenticated;
create trigger zz_checa_dono before insert or update on public.venda_promocoes
  for each row execute function privado.checa_dono_refs('promocao_id', 'promocoes', 'venda_id', 'vendas');

-- Usos de cada promoção (vendas não canceladas), por cliente.
create view public.promocoes_usos with (security_invoker = true) as
select vp.promocao_id, v.cliente_id, count(*)::integer as usos, sum(vp.desconto_cents)::bigint as desconto_cents
from public.venda_promocoes vp join public.vendas v on v.id = vp.venda_id
where v.cancelada_em is null and vp.promocao_id is not null
group by vp.promocao_id, v.cliente_id;
grant select on public.promocoes_usos to authenticated;

-- ── Venda: margens padrão vindas das Regras ──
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
    -- Margem: a da pessoa; senão a padrão das Regras de venda (Ajustes); senão 5% / 10%.
    v_bps := case v_tipo
      when 'colaborador' then coalesce(v_cli.margem_colaborador_bps,
        (select (regras ->> 'margemColaboradorBps')::integer from preferencias where owner_id = auth.uid()), 500)
      else coalesce(v_cli.margem_entregador_bps,
        (select (regras ->> 'margemEntregadorBps')::integer from preferencias where owner_id = auth.uid()), 1000) end;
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

-- ── Venda sem duplicar + promoções (confere se está ativa e os limites de uso no banco) ──
create or replace function public.registrar_venda_unica(p jsonb, p_chave uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v uuid;
  pr jsonb;
  v_promo promocoes;
  v_usos integer;
  v_cli uuid := nullif(p ->> 'cliente_id', '')::uuid;
begin
  if v_uid is null then raise exception 'sem sessão'; end if;
  if p_chave is null then raise exception 'chave de envio obrigatória'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || p_chave::text, 0));
  select id into v from vendas where owner_id = v_uid and chave_envio = p_chave;
  if found then return v; end if;

  v := registrar_venda(p - 'promocoes');
  update vendas set chave_envio = p_chave where id = v;

  for pr in select * from jsonb_array_elements(coalesce(p -> 'promocoes', '[]'::jsonb)) loop
    select * into v_promo from promocoes where id = (pr ->> 'id')::uuid and owner_id = v_uid for update;
    if not found or not v_promo.ativa then raise exception 'promoção indisponível (recarregue a página)'; end if;
    if v_promo.limite_total is not null then
      select count(*) into v_usos from venda_promocoes vp join vendas x on x.id = vp.venda_id
      where vp.promocao_id = v_promo.id and x.cancelada_em is null;
      if v_usos >= v_promo.limite_total then raise exception 'a promoção "%" esgotou', v_promo.nome; end if;
    end if;
    if v_promo.limite_por_cliente is not null then
      if v_cli is null then raise exception 'a promoção "%" precisa do cliente escolhido', v_promo.nome; end if;
      select count(*) into v_usos from venda_promocoes vp join vendas x on x.id = vp.venda_id
      where vp.promocao_id = v_promo.id and x.cancelada_em is null and x.cliente_id = v_cli;
      if v_usos >= v_promo.limite_por_cliente then raise exception 'esse cliente já usou a promoção "%"', v_promo.nome; end if;
    end if;
    insert into venda_promocoes (owner_id, venda_id, promocao_id, nome, desconto_cents, frete_gratis)
    values (v_uid, v, v_promo.id, v_promo.nome, greatest(0, coalesce((pr ->> 'desconto_cents')::bigint, 0)),
            coalesce((pr ->> 'frete_gratis')::boolean, false));
  end loop;
  return v;
end;
$$;
