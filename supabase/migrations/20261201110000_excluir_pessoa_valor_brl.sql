-- Valor da conta em aberto no formato brasileiro (R$ 5.500,00) na mensagem de exclusão de pessoa.
create or replace function public.excluir_pessoa(p_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_p pessoas;
  v_aberto bigint;
  v_exclusao uuid;
begin
  select * into v_p from pessoas where id = p_id and owner_id = auth.uid() for update;
  if not found then raise exception 'pessoa não encontrada'; end if;
  if v_p.excluida_em is not null then raise exception 'essa pessoa já foi excluída'; end if;

  select coalesce(sum(restante_cents), 0) into v_aberto
  from contas_saldo where pessoa_id = p_id and owner_id = auth.uid() and cancelada_em is null and restante_cents > 0;
  if v_aberto > 0 then
    raise exception 'essa pessoa tem contas em aberto (R$ %); quite ou cancele antes de excluir',
      replace(replace(replace(to_char(v_aberto / 100.0, 'FM999,999,990.00'), ',', '#'), '.', ','), '#', '.');
  end if;

  update pessoas set arquivada = true, excluida_em = now(), updated_at = now() where id = p_id;

  insert into exclusoes (owner_id, tipo, entidade, registro_id, nome, resumo)
  values (
    auth.uid(), 'lixeira', 'pessoa', p_id, v_p.nome,
    jsonb_build_object(
      'compras', (select count(*) from vendas where cliente_id = p_id and cancelada_em is null),
      'estava_arquivada', v_p.arquivada
    )
  )
  returning id into v_exclusao;
  return v_exclusao;
end;
$$;
