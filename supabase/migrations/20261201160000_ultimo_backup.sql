-- Lembrete de backup: guarda quando o usuário baixou o último backup (o plano grátis não guarda cópias para baixar).
alter table public.preferencias add column ultimo_backup timestamptz;
