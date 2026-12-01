-- Cor do card: degradê de até 3 cores ("#a,#b,#c").
alter table public.produtos drop constraint produtos_menu_cor_check;
alter table public.produtos add constraint produtos_menu_cor_check check (menu_cor ~ '^#[0-9a-f]{6}(,#[0-9a-f]{6}){0,2}$');
