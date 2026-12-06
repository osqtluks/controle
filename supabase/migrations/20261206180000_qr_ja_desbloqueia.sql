-- Ler o QR no celular também desbloqueia a senha rápida do aparelho liberado (entra direto, sem digitar).
create or replace function public.acesso_aprovar(p_codigo text, p_tipo text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_sid uuid := acesso_sessao_atual();
  a acessos;
  v_min integer;
begin
  if p_tipo not in ('pc', 'celular') then raise exception 'tipo inválido'; end if;
  if not exists (select 1 from acessos where session_id = v_sid and owner_id = v_uid and tipo = 'celular' and aprovado_em is not null) then
    raise exception 'só o celular principal libera outros aparelhos';
  end if;
  select * into a from acessos where codigo = p_codigo and owner_id = v_uid and codigo_expira > now() for update;
  if not found then raise exception 'QR vencido ou de outra conta: gere um novo no outro aparelho'; end if;
  select coalesce((select pc_minutos from acesso_config where owner_id = v_uid), 60) into v_min;
  update acessos set tipo = p_tipo, aprovado_em = now(), aprovado_por = v_sid, codigo = null, codigo_expira = null,
    expira_em = case when p_tipo = 'pc' then now() + make_interval(mins => v_min) end,
    -- quem liberou já passou pela senha rápida no celular: o aparelho liberado entra direto
    desbloqueado_ate = now() + make_interval(mins => coalesce((select pin_minutos from acesso_config where owner_id = v_uid), 5))
  where session_id = a.session_id;
end;
$$;
