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
