-- Sessões de teste: cada sessão é uma CONTA à parte (um usuário do Supabase Auth), começando vazia.
-- Como todo dado do sistema já é separado por owner_id + RLS, uma sessão nunca enxerga nem mexe
-- nos dados da conta real (nem o contrário). A troca entre elas é feita pelo servidor do app.
--
-- sessoes: quem é o dono (a conta real) de cada conta de teste. Só o servidor (chave secreta) lê e grava.

create table public.sessoes (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  dono_id uuid not null references auth.users(id) on delete cascade,
  nome text not null check (char_length(trim(nome)) between 1 and 60),
  cor text not null default '#f59e0b' check (cor ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now(),
  check (usuario_id <> dono_id)
);
create index sessoes_dono_idx on public.sessoes (dono_id, created_at);
alter table public.sessoes enable row level security; -- sem policy: o app logado não lê nem grava
revoke all on public.sessoes from anon, authenticated;

-- Produto com consumo não é apagado... exceto quando a sessão de teste inteira está sendo apagada.
create or replace function public.fn_produto_com_consumo()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_setting('app.apagando_sessao', true) = 'on' then return old; end if;
  if exists (select 1 from consumos where produto_id = old.id) then
    raise exception 'este produto tem consumo registrado; deixe-o na Lixeira para manter o histórico';
  end if;
  return old;
end;
$$;

-- Apaga uma sessão de teste e TUDO dela (a conta e, em cascata, todos os registros).
-- Só para contas que estão em `sessoes` (a conta real nunca entra lá). Só o servidor chama.
create or replace function public.apagar_sessao(p_usuario uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from sessoes where usuario_id = p_usuario) then
    raise exception 'essa conta não é uma sessão de teste';
  end if;
  perform set_config('app.excluindo_produto', 'on', true); -- libera lotes/movimentos
  perform set_config('app.apagando_sessao', 'on', true);
  delete from auth.users where id = p_usuario;
  perform set_config('app.excluindo_produto', 'off', true);
  perform set_config('app.apagando_sessao', 'off', true);
end;
$$;
revoke execute on function public.apagar_sessao(uuid) from public, anon, authenticated;
grant execute on function public.apagar_sessao(uuid) to service_role;
