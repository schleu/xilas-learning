-- xilas-learning — Migration 008
-- Torna o catálogo de conteúdo geral (somente leitura para estudantes) e separa
-- o estado pessoal de inscrição/progresso por usuário.
-- A inserção e manutenção do catálogo passam a ser feitas por outra aplicação.

-- ============================================================================
-- 1. Novas tabelas de estado pessoal por usuário
-- ============================================================================

create table if not exists public.user_concursos (
  user_id uuid not null references public.profiles(id) on delete cascade,
  concurso_id uuid not null references public.concursos(id) on delete cascade,
  inscricao_feita boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, concurso_id)
);

create trigger trg_user_concursos_updated_at
  before update on public.user_concursos
  for each row execute function public.set_updated_at();

create table if not exists public.user_conteudo_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  conteudo_id uuid not null references public.conteudos_programaticos(id) on delete cascade,
  concluido boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, conteudo_id)
);

create trigger trg_user_conteudo_progress_updated_at
  before update on public.user_conteudo_progress
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 2. Migração de dados pessoais ANTES de remover colunas legadas
-- ============================================================================

insert into public.user_concursos (user_id, concurso_id, inscricao_feita)
select user_id, id, inscricao_feita
from public.concursos
where inscricao_feita = true
  and user_id is not null
on conflict (user_id, concurso_id) do update
  set inscricao_feita = excluded.inscricao_feita;

insert into public.user_conteudo_progress (user_id, conteudo_id, concluido)
select user_id, id, concluido
from public.conteudos_programaticos
where concluido = true
  and user_id is not null
on conflict (user_id, conteudo_id) do update
  set concluido = excluded.concluido;

-- ============================================================================
-- 3. RLS nas tabelas de estado pessoal
-- ============================================================================

alter table public.user_concursos enable row level security;
alter table public.user_conteudo_progress enable row level security;

create policy "user_concursos_own_all" on public.user_concursos
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "user_conteudo_progress_own_all" on public.user_conteudo_progress
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ============================================================================
-- 4. Remover policies e índices antigos dependentes de user_id no catálogo
-- ============================================================================

drop policy if exists "concursos_own_all" on public.concursos;
drop policy if exists "conteudos_own_all" on public.conteudos_programaticos;
drop policy if exists "materias_own_all" on public.materias;
drop policy if exists "assuntos_own_all" on public.assuntos;
drop policy if exists "flashcards_own_all" on public.flashcards;
drop policy if exists "flipcards_own_all" on public.flipcards;
drop policy if exists "questoes_own_all" on public.questoes;

drop index if exists public.idx_concursos_user_data_prova;
drop index if exists public.idx_materias_user;
drop index if exists public.idx_flashcards_materia_nivel;
drop index if exists public.idx_flipcards_materia_nivel;
drop index if exists public.idx_questoes_materia_tipo_nivel;

-- ============================================================================
-- 5. Desvincular tabelas de conteúdo de user_id e remover flags pessoais
-- ============================================================================

alter table public.concursos
  drop column if exists user_id,
  drop column if exists inscricao_feita;

alter table public.conteudos_programaticos
  drop column if exists user_id,
  drop column if exists concluido;

alter table public.materias
  drop column if exists user_id;

alter table public.assuntos
  drop column if exists user_id;

alter table public.flashcards
  drop column if exists user_id;

alter table public.flipcards
  drop column if exists user_id;

alter table public.questoes
  drop column if exists user_id;

-- ============================================================================
-- 6. Novos índices do catálogo geral e de estado pessoal
-- ============================================================================

create index if not exists idx_concursos_data_prova
  on public.concursos(data_prova);

create index if not exists idx_materias_concurso
  on public.materias(concurso_id);

create index if not exists idx_flashcards_materia_nivel
  on public.flashcards(materia_id, nivel);

create index if not exists idx_flipcards_materia_nivel
  on public.flipcards(materia_id, nivel);

create index if not exists idx_questoes_materia_tipo_nivel
  on public.questoes(materia_id, tipo, nivel);

create index if not exists idx_user_concursos_concurso
  on public.user_concursos(concurso_id);

create index if not exists idx_user_conteudo_progress_conteudo
  on public.user_conteudo_progress(conteudo_id);

-- ============================================================================
-- 7. RLS somente leitura (SELECT) para usuários autenticados no catálogo geral
--    INSERT / UPDATE / DELETE ficam bloqueados para authenticated e anon
--    (escrita realizada exclusivamente por outra aplicação via service_role).
-- ============================================================================

create policy "concursos_select_authenticated" on public.concursos
  for select to authenticated using (true);

create policy "conteudos_select_authenticated" on public.conteudos_programaticos
  for select to authenticated using (true);

create policy "materias_select_authenticated" on public.materias
  for select to authenticated using (true);

create policy "assuntos_select_authenticated" on public.assuntos
  for select to authenticated using (true);

create policy "flashcards_select_authenticated" on public.flashcards
  for select to authenticated using (true);

create policy "flipcards_select_authenticated" on public.flipcards
  for select to authenticated using (true);

create policy "questoes_select_authenticated" on public.questoes
  for select to authenticated using (true);
