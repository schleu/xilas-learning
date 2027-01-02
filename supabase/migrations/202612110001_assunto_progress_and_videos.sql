-- xilas-learning — Migration 009
-- Adiciona coluna videos (jsonb) em assuntos e tabela pessoal user_assunto_progress.

alter table public.assuntos
  add column if not exists videos jsonb not null default '[]'::jsonb;

create table if not exists public.user_assunto_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  assunto_id uuid not null references public.assuntos(id) on delete cascade,
  estudado boolean not null default false,
  estudado_em timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, assunto_id)
);

create index if not exists idx_user_assunto_progress_assunto
  on public.user_assunto_progress(assunto_id);

create trigger trg_user_assunto_progress_updated_at
  before update on public.user_assunto_progress
  for each row execute function public.set_updated_at();

alter table public.user_assunto_progress enable row level security;

create policy "user_assunto_progress_own_all" on public.user_assunto_progress
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
