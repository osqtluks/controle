-- Cultivo: ambientes (com o desenho do espaço em retângulos medidos e mescláveis),
-- plantas (fases, genética), diário (rega, nutrientes, medições, podas, fotos, colheita).
-- A colheita NÃO vira estoque (pedido do usuário): fica só registrada no diário.

create table public.cult_ambientes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (char_length(trim(nome)) between 1 and 60),
  tipo text not null default 'indoor' check (tipo in ('indoor', 'outdoor', 'estufa')),
  -- [{ id, x, y, w, h, grupo }] em cm; mesmo grupo = área mesclada
  formas jsonb not null default '[]'::jsonb check (jsonb_typeof(formas) = 'array'),
  altura_cm integer check (altura_cm is null or altura_cm > 0),
  luz text check (luz is null or char_length(luz) <= 200),
  luz_watts integer check (luz_watts is null or luz_watts >= 0),
  notas text check (notas is null or char_length(notas) <= 2000),
  arquivado boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.cult_ambientes enable row level security;
create policy dono on public.cult_ambientes for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
grant select, insert, update on public.cult_ambientes to authenticated;
create trigger cult_ambientes_historico after insert or update or delete on public.cult_ambientes
  for each row execute function public.fn_registrar_historico();

create table public.cult_plantas (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (char_length(trim(nome)) between 1 and 60),
  genetica text check (genetica is null or char_length(genetica) <= 80),
  banco text check (banco is null or char_length(banco) <= 80),
  tipo text not null default 'foto' check (tipo in ('foto', 'auto')),
  origem text not null default 'semente' check (origem in ('semente', 'clone')),
  ambiente_id uuid references public.cult_ambientes(id) on delete set null,
  -- posição do vaso no desenho do ambiente (cm)
  pos_x integer,
  pos_y integer,
  vaso_litros numeric(6, 1) check (vaso_litros is null or vaso_litros > 0),
  substrato text check (substrato is null or char_length(substrato) <= 80),
  fase text not null default 'germinacao'
    check (fase in ('germinacao', 'muda', 'vegetativo', 'floracao', 'secagem', 'cura', 'finalizada')),
  inicio date not null default current_date,
  fase_desde date not null default current_date,
  foto_path text,
  notas text check (notas is null or char_length(notas) <= 2000),
  arquivada boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index cult_plantas_ambiente_idx on public.cult_plantas (ambiente_id);
alter table public.cult_plantas enable row level security;
create policy dono on public.cult_plantas for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
grant select, insert, update on public.cult_plantas to authenticated;
create trigger cult_plantas_historico after insert or update or delete on public.cult_plantas
  for each row execute function public.fn_registrar_historico();

-- Diário. tipo + dados jsonb:
--   rega {agua_l, ph, ec, ppm, runoff_ph, runoff_ec} · nutrientes {agua_l, itens:[{nome, ml_l}], ph, ec}
--   medicao {temp_c, umidade, vpd, altura_cm, ppfd, horas_luz} · fase {de, para}
--   colheita {umido_g, seco_g} · poda/treino/transplante/observacao/problema/foto: só nota/foto
create table public.cult_registros (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  planta_id uuid references public.cult_plantas(id) on delete cascade,
  ambiente_id uuid references public.cult_ambientes(id) on delete cascade,
  em timestamptz not null default now(),
  tipo text not null check (tipo in ('rega', 'nutrientes', 'medicao', 'poda', 'treino', 'transplante', 'fase',
                                     'observacao', 'problema', 'colheita', 'foto')),
  dados jsonb not null default '{}'::jsonb,
  nota text check (nota is null or char_length(nota) <= 2000),
  foto_path text,
  created_at timestamptz not null default now(),
  check (planta_id is not null or ambiente_id is not null)
);
create index cult_registros_planta_idx on public.cult_registros (planta_id, em desc);
create index cult_registros_ambiente_idx on public.cult_registros (ambiente_id, em desc);
alter table public.cult_registros enable row level security;
create policy dono on public.cult_registros for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
grant select, insert, delete on public.cult_registros to authenticated;

-- Fotos do cultivo (privadas, pasta do dono)
insert into storage.buckets (id, name, public) values ('cultivo', 'cultivo', false) on conflict (id) do nothing;
create policy "cultivo: dono le" on storage.objects for select to authenticated
  using (bucket_id = 'cultivo' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "cultivo: dono envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'cultivo' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "cultivo: dono apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'cultivo' and (storage.foldername(name))[1] = (select auth.uid())::text);
