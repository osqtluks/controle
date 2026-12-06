-- Regra do dono: no CELULAR entra sem QR (só a senha rápida); a trava com QR é só para o computador.
-- Antes só o 1º celular era reconhecido; reinstalar o app (sessão nova) caía na trava como se fosse PC.
-- Agora qualquer sessão aberta num celular vira "celular de confiança" sozinha (e pode liberar o PC pelo QR).
create or replace function public.acesso_celular_auto(p_ua text, p_aparelho text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_sid uuid := acesso_sessao_atual();
begin
  if v_uid is null or v_sid is null then raise exception 'sem sessão'; end if;
  if coalesce(p_ua, '') !~* '(android|iphone|ipod|ipad|mobile)' then return false; end if;
  insert into acessos (session_id, owner_id, tipo, aparelho, aprovado_em, aprovado_por)
  values (v_sid, v_uid, 'celular', left(p_aparelho, 200), now(), v_sid)
  on conflict (session_id) do update set tipo = 'celular', aprovado_em = coalesce(acessos.aprovado_em, now()),
    expira_em = null, codigo = null, codigo_expira = null
  where acessos.owner_id = v_uid;
  return true;
end;
$$;
revoke execute on function public.acesso_celular_auto(text, text) from public, anon;
grant execute on function public.acesso_celular_auto(text, text) to authenticated;

-- Liberada antes da sessão estar autorizada (como as outras de entrada).
create or replace function guarda.checa_requisicao()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(current_setting('request.path', true), '') in
     ('/rpc/acesso_situacao', '/rpc/acesso_pedir', '/rpc/acesso_tornar_celular', '/rpc/acesso_recuperar',
      '/rpc/pin_conferir', '/rpc/pin_trancar', '/rpc/acesso_celular_auto') then
    return;
  end if;
  if not guarda.sessao_ok() then
    raise exception 'aparelho não autorizado: libere pelo QR no seu celular' using errcode = '42501';
  end if;
end;
$$;
