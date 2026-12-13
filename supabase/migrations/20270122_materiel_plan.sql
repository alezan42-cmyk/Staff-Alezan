-- Centrale / matos : plan de la centrale (zones où ranger les malles), note par objet et listes « à prendre » (ex. 24h vélo).
-- Aucune donnée personnelle. Accès réservé aux chefs, comme le reste du matériel.

alter table public.equipment_items add column if not exists note text check (note is null or length(note) <= 300);

-- Plan : une zone = un rectangle sur une grille (colonnes × lignes, réglable côté site).
-- Une ouverture (porte, fenêtre) est collée à un mur : side = top/right/bottom/left ; x/w (murs haut et bas) ou y/h (murs gauche et droit).
create table if not exists public.equipment_zones (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'zone' check (kind in ('zone', 'door', 'window')),
  name text not null check (length(trim(name)) between 1 and 120),
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  x int not null default 0 check (x between 0 and 200),
  y int not null default 0 check (y between 0 and 200),
  w int not null default 4 check (w between 1 and 200),
  h int not null default 3 check (h between 1 and 200),
  side text check (side is null or side in ('top', 'right', 'bottom', 'left')),
  notes text check (notes is null or length(notes) <= 500),
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind = 'zone' and side is null) or (kind <> 'zone' and side is not null))
);

alter table public.equipment_trunks add column if not exists zone_id uuid references public.equipment_zones(id) on delete set null;
create index if not exists equipment_trunks_zone_idx on public.equipment_trunks(zone_id);

-- Listes « à prendre » (une par événement : 24h vélo, camp, hike…) avec leurs objets à cocher au chargement.
create table if not exists public.equipment_pack_lists (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),
  notes text check (notes is null or length(notes) <= 1000),
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.equipment_pack_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.equipment_pack_lists(id) on delete cascade,
  label text not null check (length(trim(label)) between 1 and 160),
  quantity int not null default 1 check (quantity between 1 and 999),
  packed boolean not null default false,
  note text check (note is null or length(note) <= 300),
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists equipment_pack_items_list_idx on public.equipment_pack_items(list_id, position);

do $$
declare t text;
begin
  foreach t in array array['equipment_zones', 'equipment_pack_lists', 'equipment_pack_items'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'Chefs only') then
      execute format('create policy "Chefs only" on public.%I for all to authenticated using ((select private.is_chef())) with check ((select private.is_chef()))', t);
    end if;
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon, public', t);
  end loop;
end $$;

-- TRUNCATE contourne la RLS : seuls les droits ligne par ligne sont conservés.
revoke truncate, references, trigger on public.equipment_zones, public.equipment_pack_lists, public.equipment_pack_items from authenticated, anon;
