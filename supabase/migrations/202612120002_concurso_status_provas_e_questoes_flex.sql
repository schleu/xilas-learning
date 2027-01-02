-- xilas-learning — Migration 011
-- Adiciona status/vagas/área em concursos, tabela provas (com concurso arquivado obrigatório),
-- vínculo prova_id/numero_questao em questoes e constraint flexível (4–5 alternativas, certo/errado, escrita).

-- 1. Enum concurso_status
do $$
begin
  create type public.concurso_status as enum (
    'rumor',
    'previsto',
    'edital_publicado',
    'inscricoes_abertas',
    'em_andamento',
    'arquivado'
  );
exception
  when duplicate_object then null;
end $$;

-- 2. Novas colunas em concursos
alter table public.concursos
  add column if not exists status public.concurso_status not null default 'edital_publicado',
  add column if not exists area text,
  add column if not exists vagas_imediatas integer check (vagas_imediatas is null or vagas_imediatas >= 0),
  add column if not exists vagas_cr integer check (vagas_cr is null or vagas_cr >= 0),
  add column if not exists vagas_resumo text;

create index if not exists idx_concursos_status_data_prova
  on public.concursos(status, data_prova);

-- 3. Tabela provas
create table if not exists public.provas (
  id uuid primary key default gen_random_uuid(),
  concurso_id uuid not null references public.concursos(id) on delete cascade,
  titulo text not null,
  ano smallint check (ano is null or (ano >= 1980 and ano <= 2100)),
  orgao text,
  cargo text,
  banca_examinadora text,
  tipo_caderno text,
  prova_url text,
  gabarito_url text,
  source_url text not null check (length(trim(source_url)) > 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_provas_updated_at on public.provas;
create trigger trg_provas_updated_at
  before update on public.provas
  for each row execute function public.set_updated_at();

create or replace function public.ensure_prova_concurso_arquivado()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if not exists (
    select 1
    from public.concursos c
    where c.id = new.concurso_id
      and c.status = 'arquivado'
  ) then
    raise exception 'Provas devem estar vinculadas a um concurso com status = ''arquivado'' (concurso_id=%).', new.concurso_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_provas_concurso_arquivado on public.provas;
create trigger trg_provas_concurso_arquivado
  before insert or update of concurso_id on public.provas
  for each row execute function public.ensure_prova_concurso_arquivado();

create index if not exists idx_provas_concurso
  on public.provas(concurso_id);

create index if not exists idx_provas_banca_ano
  on public.provas(banca_examinadora, ano desc);

alter table public.provas enable row level security;

drop policy if exists "provas_select_authenticated" on public.provas;
create policy "provas_select_authenticated" on public.provas
  for select to authenticated using (true);

-- 4. Vínculo de questões a provas e constraint flexível
alter table public.questoes
  add column if not exists prova_id uuid references public.provas(id) on delete set null,
  add column if not exists numero_questao integer check (numero_questao is null or numero_questao > 0);

create index if not exists idx_questoes_prova
  on public.questoes(prova_id)
  where prova_id is not null;

create unique index if not exists idx_questoes_prova_numero_unique
  on public.questoes(prova_id, numero_questao)
  where prova_id is not null and numero_questao is not null;

alter table public.questoes
  drop constraint if exists questoes_tipo_consistencia;

alter table public.questoes
  add constraint questoes_tipo_consistencia check (
    (
      tipo = 'multipla_escolha'
      and alternativas is not null
      and alternativas ?& array['a', 'b', 'c', 'd']
      and gabarito_opcao in ('a', 'b', 'c', 'd', 'e')
      and (alternativas ? gabarito_opcao)
      and length(trim(coalesce(alternativas ->> gabarito_opcao, ''))) > 0
    )
    or
    (
      tipo = 'certo_errado'
      and gabarito_opcao in ('c', 'e')
      and (alternativas is null or alternativas ?& array['c', 'e'])
    )
    or
    (
      tipo = 'escrita'
      and resposta_esperada is not null
    )
  );
