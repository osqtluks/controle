-- "Eu": você mesmo cadastrado como pessoa (uma só por conta). Pode ser quem entregou:
-- aí não existe custo de entregador nem conta a pagar, e o frete fica todo com você.
-- "Descartar" o aviso de entrega pendente = fui eu (entrega) / já retirou (retirada).

alter table public.pessoas add column sou_eu boolean not null default false;
create unique index pessoas_um_eu on public.pessoas (owner_id) where sou_eu;

-- Devolve (e cria, se ainda não existir) a pessoa "Eu". Sempre marcada como Entregador.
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
      flags = case when 'entregador' = any (flags) then flags else flags || 'entregador' end,
      arquivada = false, excluida_em = null
    where id = v and (not ('entregador' = any (flags)) or arquivada or excluida_em is not null);
  end if;
  return v;
end;
$$;
revoke execute on function public.pessoa_eu() from public, anon;
grant execute on function public.pessoa_eu() to authenticated;

-- Entregadores de verdade (o "Eu" não deve nada a ninguém).
create or replace view public.entregadores_saldo with (security_invoker = true) as
select
  p.id as pessoa_id,
  p.nome,
  coalesce((select sum(cs.restante_cents) from public.contas_saldo cs
            where cs.pessoa_id = p.id and cs.tipo = 'pagar' and cs.origem = 'entrega' and cs.cancelada_em is null), 0)::bigint as devendo_cents,
  coalesce((select sum(ec.valor_cents) from public.entregador_creditos ec where ec.pessoa_id = p.id), 0)::bigint as credito_cents,
  (select count(*) from public.entregas e where e.entregador_id = p.id and e.status = 'feita')::integer as entregas_feitas,
  (select round(avg(e.nota), 1) from public.entregas e where e.entregador_id = p.id and e.nota is not null) as nota_media
from public.pessoas p
where 'entregador' = any (p.flags) and not p.sou_eu;

-- Confirmar: se quem entregou fui eu, não há custo de entregador (o frete é todo meu).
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
  if exists (select 1 from pessoas where id = e.entregador_id and sou_eu) then v_custo := 0; end if;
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

-- Descartar o aviso: fica entendido que fui eu que entreguei (ou que o cliente retirou), agora, sem nota.
create or replace function public.descartar_aviso_entrega(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  e entregas;
  v_eu uuid;
begin
  select * into e from entregas where id = p_id and owner_id = auth.uid() for update;
  if not found then raise exception 'entrega não encontrada'; end if;
  if e.status = 'feita' then raise exception 'essa entrega já foi confirmada'; end if;
  if e.modo = 'entrega' then
    v_eu := pessoa_eu();
    if e.entregador_id is distinct from v_eu then
      update entregas set entregador_id = v_eu, updated_at = now() where id = p_id;
    end if;
  end if;
  perform confirmar_entrega(p_id, jsonb_build_object('detalhes', 'aviso descartado (fui eu)'));
end;
$$;
revoke execute on function public.descartar_aviso_entrega(uuid) from public, anon;
grant execute on function public.descartar_aviso_entrega(uuid) to authenticated;
