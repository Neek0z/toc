-- Plateau normal (au moins 4 branches) ou rapide (une branche par joueur) : change quelque chose à 2 ou 3 joueurs seulement
alter table public.toc_parties add column if not exists grand boolean not null default true;
