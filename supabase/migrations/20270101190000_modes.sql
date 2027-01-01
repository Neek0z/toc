-- Modes de jeu : classique, fou, chute (tout s'effondre), ensemble (tous ensemble). Un classement par mode
alter table public.toc_parties add column if not exists mode text not null default 'classique';
alter table public.toc_resultats add column if not exists mode text not null default 'classique';
update public.toc_resultats set mode = 'fou' where fou and mode = 'classique';
