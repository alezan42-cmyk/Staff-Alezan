-- Type de parent normalisé dans parent_contacts.relationship : papa, maman ou np (non précisé).
-- La table est protégée par la permission « parent_contacts » (rôle Communication) et ne contenait aucune ligne à la date de la migration.
alter table public.parent_contacts drop constraint if exists parent_contacts_relationship_check;
alter table public.parent_contacts add constraint parent_contacts_relationship_check
  check (relationship is null or relationship in ('papa', 'maman', 'np'));
