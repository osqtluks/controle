-- De onde veio cada lançamento de Finanças.
-- Extrato: já se sabe por fin_importados.lancamento_id (com o pagamento → conta → venda).
-- Correção: agora o lançamento novo guarda qual ele substituiu (corrige_id).
-- Manual: nenhum dos dois.
-- Nada do passado é alterado: correções feitas antes desta migration aparecem como manuais.

alter table public.fin_lancamentos
  add column corrige_id uuid references public.fin_lancamentos(id) on delete set null;
create index fin_lancamentos_corrige_idx on public.fin_lancamentos (corrige_id) where corrige_id is not null;

-- Referências sempre do mesmo dono: o gatilho já existia; recriado incluindo a coluna nova.
drop trigger if exists zz_checa_dono on public.fin_lancamentos;
create trigger zz_checa_dono before insert or update on public.fin_lancamentos
  for each row execute function privado.checa_dono_refs(
    'carteira_id', 'fin_carteiras', 'destino_id', 'fin_carteiras', 'categoria_id', 'fin_categorias', 'corrige_id', 'fin_lancamentos');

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
  insert into fin_lancamentos (owner_id, tipo, carteira_id, destino_id, categoria_id, valor_cents, data, descricao, corrige_id)
  values (l.owner_id, v_tipo, (p ->> 'carteira_id')::uuid,
          case when v_tipo = 'transferencia' then (p ->> 'destino_id')::uuid end,
          case when v_tipo <> 'transferencia' then nullif(p ->> 'categoria_id', '')::uuid end,
          (p ->> 'valor_cents')::bigint, (p ->> 'data')::date, nullif(trim(p ->> 'descricao'), ''), p_id)
  returning id into v;
  return v;
end;
$$;
revoke execute on function public.fin_corrigir(uuid, jsonb) from public, anon;
grant execute on function public.fin_corrigir(uuid, jsonb) to authenticated;
