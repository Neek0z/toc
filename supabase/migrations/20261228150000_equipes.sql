-- Mode en équipe
alter table public.toc_parties add column if not exists equipe boolean not null default false;
