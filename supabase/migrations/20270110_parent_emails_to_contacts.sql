-- Les adresses e-mail des parents vivent désormais dans public.parent_contacts (type maman / papa / np).
-- Cette migration y recopie les anciennes colonnes scouts.parent_email_1/2 :
--  - une adresse déjà présente pour le même scout et la même saison (déjà classée papa/maman) n'est pas dupliquée ;
--  - toute autre adresse est ajoutée avec le type « np » (non précisé).
-- Les colonnes parent_email_1/2 ne sont PAS supprimées (sauvegarde, archives) : l'application ne les lit plus que pour les archives.
insert into public.parent_contacts (scout_id, season, parent_name, email, relationship)
select distinct s.id, s.season, 'Parent', lower(trim(x)), 'np'
from public.scouts s
cross join lateral regexp_split_to_table(coalesce(s.parent_email_1, '') || ' ' || coalesce(s.parent_email_2, ''), '[;,\s]+') as x
where s.season is not null
  and x ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'
on conflict (scout_id, season, email) do nothing;
