-- Réglages de la table (règles changées, force des robots, victoires à atteindre) et soirée en cours
alter table public.toc_parties add column if not exists options jsonb;
alter table public.toc_parties add column if not exists soiree jsonb;
