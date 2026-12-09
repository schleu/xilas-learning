-- xilas-learning — Migration Inicial (SDD Spec 01)
-- Cria ENUMs, tabelas, constraints, triggers, índices, RLS e RPCs de gamificação.

-- ============================================================================
-- 1. ENUMs
-- ============================================================================
create type public.conteudo_tipo as enum ('geral', 'especifico');

create type public.atividade_nivel as enum (
  'iniciante',
  'intermediario',
  'avancado',
  'especialista'
);

create type public.atividade_tipo as enum (
  'flashcard',
  'flipcard',
  'quiz',
  'quiz_escrito',
  'simulado'
);

create type public.pontuacao_modo as enum (
  'com_tempo',
  'sem_tempo'
);

create type public.questao_tipo as enum (
  'multipla_escolha',
  'escrita'
);

create type public.sessao_encerramento_motivo as enum (
  'concluido',
  'tempo_esgotado',
  'saida_janela',
  'abandonado'
);

-- ============================================================================
-- 2. Função utilitária para updated_at
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 3. Tabelas
-- ============================================================================

-- 3.1 profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  avatar_url text,
  show_in_global_ranking boolean not null default true,
  total_points integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      split_part(coalesce(new.email, 'estudante'), '@', 1)
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3.2 concursos
create table public.concursos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  titulo text not null,
  descricao text not null default '',
  valor numeric(10, 2),
  data_prova date,
  data_inscricao_inicio date,
  data_inscricao_fim date,
  inscricao_feita boolean not null default false,
  edital_url text,
  edital_resumo text,
  banca_examinadora text,
  source_url text,
  scraped_metadata jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_concursos_updated_at
  before update on public.concursos
  for each row execute function public.set_updated_at();

-- 3.3 materias
create table public.materias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  concurso_id uuid references public.concursos(id) on delete set null,
  nome text not null,
  descricao text,
  cor text not null default '#3b82f6',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_materias_updated_at
  before update on public.materias
  for each row execute function public.set_updated_at();

-- 3.4 conteudos_programaticos
create table public.conteudos_programaticos (
  id uuid primary key default gen_random_uuid(),
  concurso_id uuid not null references public.concursos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  tipo public.conteudo_tipo not null,
  titulo text not null,
  descricao text,
  materia_id uuid references public.materias(id) on delete set null,
  concluido boolean not null default false,
  ordem integer not null default 0,
  created_at timestamptz not null default now()
);

-- 3.5 assuntos
create table public.assuntos (
  id uuid primary key default gen_random_uuid(),
  materia_id uuid not null references public.materias(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  titulo text not null,
  descricao text not null default '',
  ordem integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_assuntos_updated_at
  before update on public.assuntos
  for each row execute function public.set_updated_at();

-- 3.6 flashcards
create table public.flashcards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  materia_id uuid not null references public.materias(id) on delete cascade,
  assunto_id uuid not null references public.assuntos(id) on delete cascade,
  nivel public.atividade_nivel not null default 'iniciante',
  topicos text[] not null check (cardinality(topicos) >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_flashcards_updated_at
  before update on public.flashcards
  for each row execute function public.set_updated_at();

-- 3.7 flipcards
create table public.flipcards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  materia_id uuid not null references public.materias(id) on delete cascade,
  assunto_id uuid references public.assuntos(id) on delete set null,
  nivel public.atividade_nivel not null default 'iniciante',
  pergunta text not null,
  resposta text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_flipcards_updated_at
  before update on public.flipcards
  for each row execute function public.set_updated_at();

-- 3.8 questoes
create table public.questoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  materia_id uuid not null references public.materias(id) on delete cascade,
  assunto_id uuid references public.assuntos(id) on delete set null,
  tipo public.questao_tipo not null,
  nivel public.atividade_nivel not null default 'iniciante',
  enunciado text not null,
  alternativas jsonb,
  gabarito_opcao char(1) check (gabarito_opcao in ('a', 'b', 'c', 'd', 'e')),
  resposta_esperada text,
  explicacao text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint questoes_tipo_consistencia check (
    (
      tipo = 'multipla_escolha'
      and alternativas is not null
      and alternativas ?& array['a', 'b', 'c', 'd', 'e']
      and gabarito_opcao is not null
    )
    or
    (
      tipo = 'escrita'
      and resposta_esperada is not null
    )
  )
);

create trigger trg_questoes_updated_at
  before update on public.questoes
  for each row execute function public.set_updated_at();

-- 3.9 activity_sessions
create table public.activity_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  materia_id uuid not null references public.materias(id) on delete cascade,
  tipo public.atividade_tipo not null,
  nivel public.atividade_nivel not null,
  pontuacao_modo public.pontuacao_modo not null,
  config jsonb not null default '{}'::jsonb,
  total_itens integer not null default 0 check (total_itens >= 0),
  itens_respondidos integer not null default 0 check (itens_respondidos >= 0),
  total_acertos integer not null default 0 check (total_acertos >= 0),
  pontuacao_total integer not null default 0 check (pontuacao_total >= 0),
  duracao_segundos integer not null default 0 check (duracao_segundos >= 0),
  encerramento_motivo public.sessao_encerramento_motivo,
  iniciada_em timestamptz not null default now(),
  encerrada_em timestamptz
);

-- Atualiza cache total_points em profiles quando uma sessão é concluída/atualizada
create or replace function public.sync_profile_total_points()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
begin
  v_user_id := coalesce(new.user_id, old.user_id);

  update public.profiles p
  set total_points = coalesce((
    select sum(s.pontuacao_total)::integer
    from public.activity_sessions s
    where s.user_id = v_user_id
      and s.encerrada_em is not null
  ), 0)
  where p.id = v_user_id;

  return coalesce(new, old);
end;
$$;

create trigger trg_sessions_sync_points
  after insert or update of pontuacao_total, encerrada_em or delete
  on public.activity_sessions
  for each row execute function public.sync_profile_total_points();

-- 3.10 activity_answers
create table public.activity_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.activity_sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_ref_id uuid not null,
  ordem integer not null,
  resposta_usuario text,
  acertou boolean not null default false,
  score_percentual numeric(5, 2),
  tempo_gasto_ms integer,
  pontos_ganhos integer not null default 0 check (pontos_ganhos >= 0),
  ai_feedback text,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 4. Índices
-- ============================================================================
create index idx_concursos_user_data_prova on public.concursos(user_id, data_prova);
create index idx_conteudos_concurso_tipo on public.conteudos_programaticos(concurso_id, tipo, ordem);
create index idx_materias_user on public.materias(user_id);
create index idx_assuntos_materia on public.assuntos(materia_id, ordem);
create index idx_flashcards_materia_nivel on public.flashcards(user_id, materia_id, nivel);
create index idx_flipcards_materia_nivel on public.flipcards(user_id, materia_id, nivel);
create index idx_questoes_materia_tipo_nivel on public.questoes(user_id, materia_id, tipo, nivel);
create index idx_sessions_user_encerrada on public.activity_sessions(user_id, encerrada_em desc);
create index idx_answers_session on public.activity_answers(session_id, ordem);

-- ============================================================================
-- 5. Row Level Security (RLS)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.concursos enable row level security;
alter table public.conteudos_programaticos enable row level security;
alter table public.materias enable row level security;
alter table public.assuntos enable row level security;
alter table public.flashcards enable row level security;
alter table public.flipcards enable row level security;
alter table public.questoes enable row level security;
alter table public.activity_sessions enable row level security;
alter table public.activity_answers enable row level security;

-- profiles: apenas o próprio usuário
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Helper policies por tabela privada
create policy "concursos_own_all" on public.concursos
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "conteudos_own_all" on public.conteudos_programaticos
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "materias_own_all" on public.materias
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "assuntos_own_all" on public.assuntos
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "flashcards_own_all" on public.flashcards
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "flipcards_own_all" on public.flipcards
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "questoes_own_all" on public.questoes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "sessions_own_all" on public.activity_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "answers_own_all" on public.activity_answers
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================================
-- 6. RPCs de Gamificação (Ranking Global e Evolução Pessoal)
-- ============================================================================

create or replace function public.get_global_ranking(
  p_limit integer default 50,
  p_period text default 'all_time'
)
returns table (
  rank_position bigint,
  user_id uuid,
  display_name text,
  avatar_url text,
  total_points bigint,
  total_sessions bigint,
  accuracy_rate numeric,
  is_current_user boolean
)
language sql
security definer
set search_path = public
as $$
  with filtered_sessions as (
    select
      s.user_id,
      s.pontuacao_total,
      s.total_acertos,
      s.itens_respondidos
    from public.activity_sessions s
    where s.encerrada_em is not null
      and (
        p_period = 'all_time'
        or (p_period = 'monthly' and s.encerrada_em >= now() - interval '30 days')
        or (p_period = 'weekly' and s.encerrada_em >= now() - interval '7 days')
      )
  ),
  aggregated as (
    select
      p.id as user_id,
      p.display_name,
      p.avatar_url,
      coalesce(sum(fs.pontuacao_total), 0)::bigint as total_points,
      count(fs.user_id)::bigint as total_sessions,
      case
        when coalesce(sum(fs.itens_respondidos), 0) = 0 then 0::numeric
        else round((sum(fs.total_acertos)::numeric / sum(fs.itens_respondidos)::numeric) * 100, 1)
      end as accuracy_rate
    from public.profiles p
    left join filtered_sessions fs on fs.user_id = p.id
    where p.show_in_global_ranking = true
    group by p.id, p.display_name, p.avatar_url
  )
  select
    row_number() over (order by a.total_points desc, a.accuracy_rate desc, a.display_name asc) as rank_position,
    a.user_id,
    a.display_name,
    a.avatar_url,
    a.total_points,
    a.total_sessions,
    a.accuracy_rate,
    (a.user_id = auth.uid()) as is_current_user
  from aggregated a
  order by rank_position asc
  limit greatest(1, least(coalesce(p_limit, 50), 100));
$$;

grant execute on function public.get_global_ranking(integer, text) to authenticated;

create or replace function public.get_personal_performance(
  p_materia_id uuid default null
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_result jsonb;
begin
  if v_uid is null then
    return '{}'::jsonb;
  end if;

  select jsonb_build_object(
    'summary', (
      select jsonb_build_object(
        'total_points', coalesce(sum(pontuacao_total), 0),
        'total_sessions', count(*),
        'total_acertos', coalesce(sum(total_acertos), 0),
        'total_respondidos', coalesce(sum(itens_respondidos), 0),
        'accuracy_rate', case
          when coalesce(sum(itens_respondidos), 0) = 0 then 0
          else round((sum(total_acertos)::numeric / sum(itens_respondidos)::numeric) * 100, 1)
        end
      )
      from public.activity_sessions
      where user_id = v_uid
        and encerrada_em is not null
        and (p_materia_id is null or materia_id = p_materia_id)
    ),
    'by_materia', coalesce((
      select jsonb_agg(row_to_json(t))
      from (
        select
          m.id as materia_id,
          m.nome as materia_nome,
          m.cor as materia_cor,
          count(s.id) as total_sessions,
          coalesce(sum(s.pontuacao_total), 0) as total_points,
          coalesce(sum(s.total_acertos), 0) as total_acertos,
          coalesce(sum(s.itens_respondidos), 0) as total_respondidos,
          case
            when coalesce(sum(s.itens_respondidos), 0) = 0 then 0
            else round((sum(s.total_acertos)::numeric / sum(s.itens_respondidos)::numeric) * 100, 1)
          end as accuracy_rate
        from public.activity_sessions s
        join public.materias m on m.id = s.materia_id
        where s.user_id = v_uid
          and s.encerrada_em is not null
          and (p_materia_id is null or s.materia_id = p_materia_id)
        group by m.id, m.nome, m.cor
        order by total_points desc
      ) t
    ), '[]'::jsonb),
    'by_nivel', coalesce((
      select jsonb_agg(row_to_json(t))
      from (
        select
          s.nivel,
          count(*) as total_sessions,
          coalesce(sum(s.pontuacao_total), 0) as total_points,
          case
            when coalesce(sum(s.itens_respondidos), 0) = 0 then 0
            else round((sum(s.total_acertos)::numeric / sum(s.itens_respondidos)::numeric) * 100, 1)
          end as accuracy_rate
        from public.activity_sessions s
        where s.user_id = v_uid
          and s.encerrada_em is not null
          and (p_materia_id is null or s.materia_id = p_materia_id)
        group by s.nivel
      ) t
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

grant execute on function public.get_personal_performance(uuid) to authenticated;
