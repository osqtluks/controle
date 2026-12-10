-- Funções antigas (corrigir_entrada numa entrada de produção própria) recalculam o "Pago por grama" pelo lote;
-- com custo 0 isso daria R$ 0 e esbarraria na trava. Zero vira "vazio" antes da checagem.
create or replace function privado.custo_ref_zero_vazio()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.custo_ref_cents_por_grama = 0 then new.custo_ref_cents_por_grama := null; end if;
  return new;
end;
$$;
revoke execute on function privado.custo_ref_zero_vazio() from public, anon, authenticated;
create trigger aa_custo_ref_zero_vazio before insert or update of custo_ref_cents_por_grama on public.produtos
  for each row execute function privado.custo_ref_zero_vazio();
