-- Retiring a patrol hides it from future selections while preserving past records.
alter table public.patrols add column if not exists is_active boolean not null default true;
alter table public.scout_year_records add column if not exists patrol_name text;
update public.scout_year_records r set patrol_name=p.name
from public.patrols p where p.id=r.patrol_id and r.patrol_name is null;
