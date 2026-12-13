-- Lieu de stockage d'une malle (la description reste dans la colonne notes).
alter table public.equipment_trunks add column if not exists location text check (location is null or length(location) <= 200);
