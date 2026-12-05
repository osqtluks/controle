-- O servidor (chave secreta = service_role) precisa ler/gravar a tabela de sessões; o app logado continua sem acesso.
grant select, insert, update, delete on public.sessoes to service_role;
