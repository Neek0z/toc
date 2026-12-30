-- Mode « Toc fou » : réglages de la partie, et résultats comptés dans un classement à part
alter table public.toc_parties add column if not exists fou jsonb;
alter table public.toc_resultats add column if not exists fou boolean not null default false;
