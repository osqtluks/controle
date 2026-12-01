-- Tomadas inteligentes (Coibeu e outras do app Smart Life/Tuya): conexão com a nuvem Tuya e aparelhos.

-- Conexão com o projeto da pessoa na Tuya (cada usuário usa o próprio projeto; a chave só é lida pelo dono).
create table public.tuya_conexoes (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  regiao text not null default 'us' check (regiao in ('us', 'ueaz', 'eu', 'weaz', 'cn', 'in')),
  access_id text not null check (char_length(access_id) between 10 and 64),
  access_secret text not null check (char_length(access_secret) between 16 and 128),
  testada_em timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.tuya_conexoes enable row level security;
create policy dono on public.tuya_conexoes for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
grant select, insert, update, delete on public.tuya_conexoes to authenticated;

create table public.tomadas (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (char_length(trim(nome)) between 1 and 60),
  device_id text not null check (device_id ~ '^[A-Za-z0-9]{6,40}$'),
  -- código do interruptor no aparelho (tomada simples: switch_1; régua: switch_1, switch_2...)
  codigo text not null default 'switch_1' check (codigo ~ '^[a-z0-9_]{1,30}$'),
  ambiente_id uuid references public.cult_ambientes(id) on delete set null,
  ordem integer not null default 0,
  -- último estado conhecido (para mostrar algo mesmo antes de consultar a nuvem)
  ligada boolean,
  potencia_w numeric,
  lida_em timestamptz,
  created_at timestamptz not null default now(),
  unique (owner_id, device_id, codigo)
);
create index tomadas_owner_idx on public.tomadas (owner_id, ordem);
alter table public.tomadas enable row level security;
create policy dono on public.tomadas for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
grant select, insert, update, delete on public.tomadas to authenticated;

-- Liga/desliga fica registrado (só acrescenta), para o histórico do cultivo/consumo.
create table public.tomada_eventos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tomada_id uuid not null references public.tomadas(id) on delete cascade,
  ligada boolean not null,
  origem text not null default 'app' check (origem in ('app', 'agenda')),
  em timestamptz not null default now()
);
create index tomada_eventos_idx on public.tomada_eventos (owner_id, tomada_id, em desc);
alter table public.tomada_eventos enable row level security;
create policy dono_le on public.tomada_eventos for select to authenticated using (owner_id = (select auth.uid()));
create policy dono_cria on public.tomada_eventos for insert to authenticated with check (owner_id = (select auth.uid()));
grant select, insert on public.tomada_eventos to authenticated;

-- Referências só entre registros do mesmo dono (mesma regra das outras tabelas).
create trigger zz_checa_dono before insert or update on public.tomadas
  for each row execute function privado.checa_dono_refs('ambiente_id', 'cult_ambientes');
create trigger zz_checa_dono before insert or update on public.tomada_eventos
  for each row execute function privado.checa_dono_refs('tomada_id', 'tomadas');
