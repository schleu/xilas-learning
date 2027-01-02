-- xilas-learning — Migration: assunto/origem na sessão, metadados de resposta e preferências de perfil (Specs 07 §1, 08 §3.3, 09 §5)

alter table public.activity_sessions
  add column if not exists assunto_id uuid references public.assuntos(id) on delete set null,
  add column if not exists origem text not null default 'livre';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'activity_sessions_origem_check'
      and conrelid = 'public.activity_sessions'::regclass
  ) then
    alter table public.activity_sessions
      add constraint activity_sessions_origem_check
      check (origem in ('livre', 'assunto', 'revisao_srs', 'caderno_erros', 'refazer_erros'));
  end if;
end $$;

alter table public.activity_answers
  add column if not exists assunto_id uuid references public.assuntos(id) on delete set null,
  add column if not exists item_tipo text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'activity_answers_item_tipo_check'
      and conrelid = 'public.activity_answers'::regclass
  ) then
    alter table public.activity_answers
      add constraint activity_answers_item_tipo_check
      check (item_tipo is null or item_tipo in ('flashcard', 'flipcard', 'questao'));
  end if;
end $$;

create index if not exists idx_sessions_user_assunto
  on public.activity_sessions(user_id, assunto_id);

create index if not exists idx_answers_user_item
  on public.activity_answers(user_id, item_ref_id, created_at desc);

create index if not exists idx_answers_user_assunto
  on public.activity_answers(user_id, assunto_id);

alter table public.profiles
  add column if not exists meta_minutos_semana integer not null default 300,
  add column if not exists focus_mode_auto boolean not null default true;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_meta_minutos_semana_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_meta_minutos_semana_check
      check (meta_minutos_semana between 15 and 4200);
  end if;
end $$;
