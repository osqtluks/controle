-- Venda sem duplicar: se o "Registrar venda" for enviado duas vezes (toque duplo, internet que cai e o
-- navegador reenvia), a segunda chamada com a mesma chave devolve a MESMA venda, sem baixar estoque de novo.
-- Ideia tirada da "Idempotency-Key" do DeskcommCRM.

alter table public.vendas add column chave_envio uuid;
create unique index vendas_chave_envio_uq on public.vendas (owner_id, chave_envio) where chave_envio is not null;

create function public.registrar_venda_unica(p jsonb, p_chave uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v uuid;
begin
  if v_uid is null then raise exception 'sem sessão'; end if;
  if p_chave is null then raise exception 'chave de envio obrigatória'; end if;
  -- Duas chamadas simultâneas com a mesma chave esperam uma pela outra.
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || p_chave::text, 0));
  select id into v from vendas where owner_id = v_uid and chave_envio = p_chave;
  if found then return v; end if;
  v := registrar_venda(p);
  update vendas set chave_envio = p_chave where id = v;
  return v;
end;
$$;
revoke execute on function public.registrar_venda_unica(jsonb, uuid) from public, anon;
grant execute on function public.registrar_venda_unica(jsonb, uuid) to authenticated;
