-- Parties de Toc en ligne. Une ligne par partie.
-- La table contient les mains de tous les joueurs : personne n'y accède directement,
-- seule la fonction « toc » (clé secrète) la lit et renvoie à chacun ce qu'il a le droit de voir.
create table if not exists public.toc_parties (
  code     text primary key check (code ~ '^[A-Z]{5}$'),
  statut   text not null default 'salon' check (statut in ('salon', 'jeu', 'fini')),
  n        smallint not null check (n between 2 and 8),
  sieges   jsonb not null default '[]',   -- [{nom, formes, cle (empreinte du jeton), absent}]
  etat     jsonb,                         -- état complet du moteur, mains et pioche comprises
  coups    jsonb not null default '[]',   -- derniers coups joués, numérotés par « seq »
  seq      integer not null default 0,
  version  integer not null default 1,    -- augmente à chaque changement : évite que deux écritures se marchent dessus
  cree     timestamptz not null default now(),
  maj      timestamptz not null default now()
);
create index if not exists toc_parties_maj on public.toc_parties (maj);
create index if not exists toc_parties_cree on public.toc_parties (cree);

alter table public.toc_parties enable row level security;   -- aucune règle : accès refusé par défaut
revoke all on public.toc_parties from anon, authenticated;
grant select, insert, update, delete on public.toc_parties to service_role;
-- Mode en équipe
alter table public.toc_parties add column if not exists equipe boolean not null default false;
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
-- Mode « Toc fou » : réglages de la partie, et résultats comptés dans un classement à part
alter table public.toc_parties add column if not exists fou jsonb;
alter table public.toc_resultats add column if not exists fou boolean not null default false;

-- Plateau normal (au moins 4 branches) ou rapide (une branche par joueur) : change quelque chose à 2 ou 3 joueurs seulement
alter table public.toc_parties add column if not exists grand boolean not null default true;

-- Modes de jeu : classique, fou, chute (tout s'effondre), ensemble (tous ensemble). Un classement par mode
alter table public.toc_parties add column if not exists mode text not null default 'classique';
alter table public.toc_resultats add column if not exists mode text not null default 'classique';
update public.toc_resultats set mode = 'fou' where fou and mode = 'classique';

-- Réglages de la table (règles changées, force des robots, victoires à atteindre) et soirée en cours
alter table public.toc_parties add column if not exists options jsonb;
alter table public.toc_parties add column if not exists soiree jsonb;
