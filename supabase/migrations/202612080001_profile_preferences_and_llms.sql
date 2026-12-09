-- xilas-learning — Migration 003 (SDD v2)
-- Adiciona preferências de atividades habilitadas e preferências de LLM por função em profiles.

alter table public.profiles
  add column if not exists enabled_activities public.atividade_tipo[]
    not null
    default array['flashcard', 'flipcard', 'quiz', 'quiz_escrito', 'simulado']::public.atividade_tipo[],
  add column if not exists llm_preferences jsonb
    not null
    default '{}'::jsonb;

alter table public.profiles
  drop constraint if exists profiles_enabled_activities_non_empty;

alter table public.profiles
  add constraint profiles_enabled_activities_non_empty
  check (coalesce(array_length(enabled_activities, 1), 0) >= 1);
