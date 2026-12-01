-- Segurança (revisão de 01/12):
-- A2: um valor inválido em preferencias.avisos (ex.: resumo_ativo = "x") quebrava o cast em push_pendentes /
--     tem_push_pendente e derrubava os avisos de TODOS os usuários. Agora o banco só aceita tipos válidos.
-- A6: uso_armazenamento devolvia o tamanho do banco do projeto inteiro; agora estima só os dados do usuário.

-- Limpa valores inválidos que já existam (antes da trava).
update public.preferencias set avisos = avisos - 'resumo_ativo' where avisos ? 'resumo_ativo' and jsonb_typeof(avisos -> 'resumo_ativo') <> 'boolean';
update public.preferencias set avisos = avisos - 'entregas_ativo' where avisos ? 'entregas_ativo' and jsonb_typeof(avisos -> 'entregas_ativo') <> 'boolean';
update public.preferencias set avisos = avisos - 'lembretes_ativo' where avisos ? 'lembretes_ativo' and jsonb_typeof(avisos -> 'lembretes_ativo') <> 'boolean';
update public.preferencias set avisos = avisos - 'resumo_hora'
  where avisos ? 'resumo_hora' and (jsonb_typeof(avisos -> 'resumo_hora') <> 'string' or (avisos ->> 'resumo_hora') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
update public.preferencias set avisos = avisos - 'entregas_min'
  where avisos ? 'entregas_min' and (jsonb_typeof(avisos -> 'entregas_min') <> 'number' or (avisos ->> 'entregas_min') !~ '^[0-9]{1,3}$'
        or (avisos ->> 'entregas_min')::int not between 5 and 120);

alter table public.preferencias add constraint preferencias_avisos_validos check (
  jsonb_typeof(avisos) = 'object'
  and (not avisos ? 'resumo_ativo' or jsonb_typeof(avisos -> 'resumo_ativo') = 'boolean')
  and (not avisos ? 'entregas_ativo' or jsonb_typeof(avisos -> 'entregas_ativo') = 'boolean')
  and (not avisos ? 'lembretes_ativo' or jsonb_typeof(avisos -> 'lembretes_ativo') = 'boolean')
  and (not avisos ? 'resumo_hora' or (jsonb_typeof(avisos -> 'resumo_hora') = 'string'
       and (avisos ->> 'resumo_hora') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'))
  and (not avisos ? 'entregas_min' or (jsonb_typeof(avisos -> 'entregas_min') = 'number'
       and (avisos ->> 'entregas_min') ~ '^[0-9]{1,3}$' and (avisos ->> 'entregas_min')::int between 5 and 120))
);

-- Uso por usuário: linhas e tamanho aproximado só do que é dele.
create or replace function public.uso_armazenamento()
returns jsonb language plpgsql stable security definer set search_path = public as $f$
declare
  v_uid uuid := auth.uid();
  v_linhas jsonb := '{}'::jsonb;
  v_bytes bigint := 0;
  t text;
  n bigint;
  b bigint;
begin
  if v_uid is null then raise exception 'sem sessão'; end if;
  foreach t in array array['vendas','venda_itens','produtos','lotes','movimentos_estoque','pessoas','contas','parcelas','pagamentos',
    'conta_eventos','entregas','lembretes','fin_lancamentos','cult_registros','cult_plantas','historico','exclusoes'] loop
    execute format('select count(*), coalesce(sum(pg_column_size(x.*)), 0) from public.%I x where owner_id = $1', t) into n, b using v_uid;
    v_linhas := v_linhas || jsonb_build_object(t, n);
    v_bytes := v_bytes + b;
  end loop;
  return jsonb_build_object(
    -- dados + uma folga de 2x para índices e estrutura (estimativa honesta, não o tamanho exato)
    'banco_bytes', v_bytes * 2,
    'arquivos', coalesce((
      select jsonb_agg(jsonb_build_object('bucket', bucket_id, 'bytes', bytes, 'qtd', qtd) order by bucket_id)
      from (
        select bucket_id, sum(coalesce((metadata ->> 'size')::bigint, 0)) as bytes, count(*) as qtd
        from storage.objects
        where (storage.foldername(name))[1] = v_uid::text
        group by bucket_id
      ) a), '[]'::jsonb),
    'linhas', v_linhas
  );
end;
$f$;
