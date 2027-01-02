-- xilas-learning — Migration: progresso por assunto com 4 estados e revisões (Spec 07 §2)

do $$
begin
  if not exists (
    select 1
    from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typname = 'assunto_status'
  ) then
    create type public.assunto_status as enum (
      'pendente',
      'estudando',
      'estudado',
      'revisado'
    );
  end if;
end $$;

create table if not exists public.assunto_progresso (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  assunto_id uuid not null references public.assuntos(id) on delete cascade,
  status public.assunto_status not null default 'pendente',
  estudado_em timestamptz,
  ultima_revisao_em timestamptz,
  revisoes_count integer not null default 0 check (revisoes_count >= 0),
  proxima_revisao_em date,
  notas text,
  updated_at timestamptz not null default now(),
  unique (user_id, assunto_id)
);

create index if not exists idx_assunto_progresso_user_status
  on public.assunto_progresso(user_id, status);

create index if not exists idx_assunto_progresso_due
  on public.assunto_progresso(user_id, proxima_revisao_em);

create index if not exists idx_assunto_progresso_assunto
  on public.assunto_progresso(assunto_id);

do $$
begin
  if not exists (
    select 1
    from pg_trigger
    where tgname = 'trg_assunto_progresso_updated_at'
  ) then
    create trigger trg_assunto_progresso_updated_at
      before update on public.assunto_progresso
      for each row execute function public.set_updated_at();
  end if;
end $$;

alter table public.assunto_progresso enable row level security;

drop policy if exists "assunto_progresso_own_all" on public.assunto_progresso;
create policy "assunto_progresso_own_all" on public.assunto_progresso
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Migra registros existentes de user_assunto_progress (estudado = true) preservando tabela legada
do $$
begin
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public' and table_name = 'user_assunto_progress'
  ) then
    insert into public.assunto_progresso (
      user_id,
      assunto_id,
      status,
      estudado_em,
      proxima_revisao_em
    )
    select
      user_id,
      assunto_id,
      'estudado'::public.assunto_status,
      coalesce(estudado_em, now()),
      ((coalesce(estudado_em, now()) at time zone 'America/Sao_Paulo')::date + 1)
    from public.user_assunto_progress
    where estudado = true
    on conflict (user_id, assunto_id) do nothing;
  end if;
end $$;
