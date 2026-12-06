-- A trava de aparelhos roda antes de TODA requisição da API, inclusive as do servidor com a chave secreta
-- (service_role, usada nas Sessões de teste). Sem permissão para ela, o servidor era barrado e a tela
-- dizia que faltava a SUPABASE_SECRET_KEY. Para service_role a trava sempre libera (não é aparelho de ninguém).
grant usage on schema guarda to service_role;
grant execute on function guarda.claims(), guarda.sessao_ok(), guarda.checa_requisicao() to service_role;
