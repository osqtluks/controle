-- Excluir promoção = arquivar (os usos nas vendas continuam ligados a ela; "Desfazer" devolve igual).
alter table public.promocoes add column arquivada boolean not null default false;
