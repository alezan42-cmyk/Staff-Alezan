-- Centrale / matos : malles (avec check-list), objets manquants et tentes.
-- Aucune donnée personnelle : uniquement du matériel. Accès réservé aux chefs (comme les plans de camp).
-- Les types de tente et les couleurs de malle sont du texte libre côté base : ils se règlent dans src/config/staff.config.js.

create table if not exists public.equipment_trunks (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  notes text check (notes is null or length(notes) <= 1000),
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Un objet de la check-list d'une malle. trunk_id vide = objet manquant « hors malle ».
-- quantity = ce qu'il faut ; found = ce qu'on a vraiment. Manquant = quantity - found.
create table if not exists public.equipment_items (
  id uuid primary key default gen_random_uuid(),
  trunk_id uuid references public.equipment_trunks(id) on delete cascade,
  label text not null check (length(trim(label)) between 1 and 160),
  quantity int not null default 1 check (quantity between 1 and 999),
  found int not null default 0 check (found >= 0),
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (found <= quantity)
);
create index if not exists equipment_items_trunk_idx on public.equipment_items(trunk_id, position);

create table if not exists public.equipment_tents (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),
  kind text not null check (length(trim(kind)) between 1 and 40),
  notes text check (notes is null or length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['equipment_trunks','equipment_items','equipment_tents'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('drop policy if exists "Chefs only" on public.%I', t);
    execute format('create policy "Chefs only" on public.%I for all to authenticated using ((select private.is_chef())) with check ((select private.is_chef()))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon, public', t);
  end loop;
end $$;

-- TRUNCATE contourne la RLS : on ne laisse que les droits de lecture/écriture ligne par ligne.
revoke truncate, references, trigger on public.equipment_trunks, public.equipment_items, public.equipment_tents from authenticated, anon;
