-- Scores entre amis : des groupes sans compte, et un résultat par partie finie.
-- Comme pour les parties, seule la fonction « toc » lit et écrit ces tables.
create table if not exists public.toc_groupes (
  code  text primary key check (code ~ '^[A-Z]{6}$'),
  nom   text not null check (char_length(nom) between 1 and 24),
  cree  timestamptz not null default now()
);
create table if not exists public.toc_resultats (
  id       bigint generated always as identity primary key,
  groupe   text not null references public.toc_groupes (code) on delete cascade,
  fin      timestamptz not null default now(),
  equipe   boolean not null default false,
  joueurs  jsonb not null                 -- [{nom, gagne, manges, subis, cases, victimes, ami}], personnes seulement
);
create index if not exists toc_resultats_groupe on public.toc_resultats (groupe, id desc);
create index if not exists toc_groupes_cree on public.toc_groupes (cree);
alter table public.toc_parties add column if not exists groupe jsonb;   -- {code, nom} du groupe qui compte cette partie

alter table public.toc_groupes enable row level security;   -- aucune règle : accès refusé par défaut
alter table public.toc_resultats enable row level security;
revoke all on public.toc_groupes, public.toc_resultats from anon, authenticated;
grant select, insert, update, delete on public.toc_groupes, public.toc_resultats to service_role;
