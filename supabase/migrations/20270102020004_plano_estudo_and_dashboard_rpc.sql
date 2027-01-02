-- xilas-learning — Migration: cronograma até a prova (plano_estudo, plano_item) e RPC get_dashboard_today (Spec 08 §1, §2, §3.3)

create table if not exists public.plano_estudo (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  concurso_id uuid not null references public.concursos(id) on delete cascade,
  dias_semana smallint[] not null default '{1,2,3,4,5}',
  minutos_por_dia integer not null default 60 check (minutos_por_dia between 15 and 600),
  assuntos_por_dia smallint not null default 1 check (assuntos_por_dia between 1 and 10),
  reserva_revisao_dias integer not null default 7 check (reserva_revisao_dias between 0 and 60),
  inicio date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, concurso_id)
);

create index if not exists idx_plano_estudo_concurso
  on public.plano_estudo(concurso_id);

alter table public.plano_estudo enable row level security;

drop policy if exists "plano_estudo_own_all" on public.plano_estudo;
create policy "plano_estudo_own_all" on public.plano_estudo
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create table if not exists public.plano_item (
  id uuid primary key default gen_random_uuid(),
  plano_id uuid not null references public.plano_estudo(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  data date not null,
  assunto_id uuid references public.assuntos(id) on delete cascade,
  tipo text not null check (tipo in ('estudo', 'revisao', 'simulado')),
  concluido_em timestamptz,
  ordem smallint not null default 0
);

create index if not exists idx_plano_item_user_data
  on public.plano_item(user_id, data);

create index if not exists idx_plano_item_plano
  on public.plano_item(plano_id, data, ordem);

create index if not exists idx_plano_item_assunto
  on public.plano_item(assunto_id);

alter table public.plano_item enable row level security;

drop policy if exists "plano_item_own_all" on public.plano_item;
create policy "plano_item_own_all" on public.plano_item
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- RPC única para o Dashboard "Hoje"
create or replace function public.get_dashboard_today()
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_week_start date := date_trunc('week', v_today::timestamp)::date;
  v_week_end date := (date_trunc('week', v_today::timestamp)::date + 6);
  v_proximo jsonb := null;
  v_proximo_id uuid := null;
  v_plano_hoje jsonb := '[]'::jsonb;
  v_revisoes_devidas integer := 0;
  v_assuntos_revisar integer := 0;
  v_streak_atual integer := 0;
  v_streak_recorde integer := 0;
  v_minutos_semana integer := 0;
  v_meta_minutos integer := 300;
  v_kpis jsonb;
begin
  if v_uid is null then
    return '{}'::jsonb;
  end if;

  select coalesce(meta_minutos_semana, 300)
  into v_meta_minutos
  from public.profiles
  where id = v_uid;

  -- Próximo concurso com data_prova >= hoje (prioriza inscritos)
  select c.id
  into v_proximo_id
  from public.concursos c
  left join public.user_concursos uc
    on uc.concurso_id = c.id and uc.user_id = v_uid
  where c.data_prova is not null
    and c.data_prova >= v_today
    and coalesce(c.status::text, 'previsto') <> 'arquivado'
  order by coalesce(uc.inscricao_feita, false) desc, c.data_prova asc
  limit 1;

  if v_proximo_id is not null then
    with concurso_assuntos as (
      select distinct a.id
      from public.assuntos a
      join public.materias m on m.id = a.materia_id
      where m.concurso_id = v_proximo_id
         or m.id in (
           select cp.materia_id
           from public.conteudos_programaticos cp
           where cp.concurso_id = v_proximo_id and cp.materia_id is not null
         )
    )
    select jsonb_build_object(
      'id', c.id,
      'titulo', c.titulo,
      'data_prova', c.data_prova,
      'banca_examinadora', c.banca_examinadora,
      'inscricao_feita', coalesce(uc.inscricao_feita, false),
      'dias_restantes', (c.data_prova - v_today),
      'total_assuntos', (select count(*) from concurso_assuntos),
      'assuntos_estudados', (
        select count(*)
        from concurso_assuntos ca
        join public.assunto_progresso ap
          on ap.assunto_id = ca.id and ap.user_id = v_uid
        where ap.status in ('estudado', 'revisado')
      )
    )
    into v_proximo
    from public.concursos c
    left join public.user_concursos uc
      on uc.concurso_id = c.id and uc.user_id = v_uid
    where c.id = v_proximo_id;
  end if;

  -- Plano de hoje e atrasados
  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  into v_plano_hoje
  from (
    select
      pi.id,
      pi.plano_id,
      pe.concurso_id,
      c.titulo as concurso_titulo,
      pi.data,
      pi.tipo,
      pi.assunto_id,
      a.titulo as assunto_titulo,
      m.nome as materia_nome,
      m.cor as materia_cor,
      pi.concluido_em,
      (pi.data < v_today and pi.concluido_em is null) as atrasado
    from public.plano_item pi
    join public.plano_estudo pe on pe.id = pi.plano_id and pe.ativo = true
    join public.concursos c on c.id = pe.concurso_id
    left join public.assuntos a on a.id = pi.assunto_id
    left join public.materias m on m.id = a.materia_id
    where pi.user_id = v_uid
      and (
        pi.data = v_today
        or (pi.data < v_today and pi.concluido_em is null)
      )
    order by pi.data asc, pi.ordem asc
    limit 20
  ) t;

  -- Revisões devidas hoje
  select count(*)::integer into v_revisoes_devidas
  from public.item_review
  where user_id = v_uid and proxima_em <= v_today;

  select count(*)::integer into v_assuntos_revisar
  from public.assunto_progresso
  where user_id = v_uid
    and proxima_revisao_em is not null
    and proxima_revisao_em <= v_today;

  -- Streak (gaps-and-islands) em America/Sao_Paulo
  with active_days as (
    select distinct (s.encerrada_em at time zone 'America/Sao_Paulo')::date as dia
    from public.activity_sessions s
    where s.user_id = v_uid and s.encerrada_em is not null
    union
    select distinct (ap.estudado_em at time zone 'America/Sao_Paulo')::date as dia
    from public.assunto_progresso ap
    where ap.user_id = v_uid and ap.estudado_em is not null
    union
    select distinct (ap.ultima_revisao_em at time zone 'America/Sao_Paulo')::date as dia
    from public.assunto_progresso ap
    where ap.user_id = v_uid and ap.ultima_revisao_em is not null
  ),
  islands as (
    select
      dia,
      dia - (row_number() over (order by dia))::integer as grp
    from active_days
  ),
  streaks as (
    select
      min(dia) as inicio,
      max(dia) as fim,
      count(*)::integer as tamanho
    from islands
    group by grp
  )
  select
    coalesce((
      select tamanho
      from streaks
      where fim >= v_today - 1
      order by fim desc
      limit 1
    ), 0),
    coalesce((select max(tamanho) from streaks), 0)
  into v_streak_atual, v_streak_recorde;

  -- Minutos estudados na semana corrente (seg–dom)
  select coalesce(round(sum(s.duracao_segundos)::numeric / 60.0)::integer, 0)
  into v_minutos_semana
  from public.activity_sessions s
  where s.user_id = v_uid
    and s.encerrada_em is not null
    and (s.encerrada_em at time zone 'America/Sao_Paulo')::date between v_week_start and v_week_end;

  -- KPIs compactos
  select jsonb_build_object(
    'total_points', coalesce((
      select sum(pontuacao_total)::integer
      from public.activity_sessions
      where user_id = v_uid and encerrada_em is not null
    ), 0),
    'total_sessions', (
      select count(*)::integer
      from public.activity_sessions
      where user_id = v_uid and encerrada_em is not null
    ),
    'accuracy_rate', coalesce((
      select case
        when coalesce(sum(itens_respondidos), 0) = 0 then 0
        else round((sum(total_acertos)::numeric / sum(itens_respondidos)::numeric) * 100, 1)
      end
      from public.activity_sessions
      where user_id = v_uid and encerrada_em is not null
    ), 0),
    'materias_count', (select count(*)::integer from public.materias),
    'concursos_count', (
      select count(*)::integer
      from public.concursos
      where coalesce(status::text, 'previsto') <> 'arquivado'
    )
  ) into v_kpis;

  return jsonb_build_object(
    'proximo_concurso', v_proximo,
    'plano_hoje', v_plano_hoje,
    'revisoes_devidas', v_revisoes_devidas,
    'assuntos_revisar', v_assuntos_revisar,
    'streak', jsonb_build_object(
      'atual', v_streak_atual,
      'recorde', v_streak_recorde
    ),
    'meta_semana', jsonb_build_object(
      'minutos_estudados', v_minutos_semana,
      'meta_minutos', v_meta_minutos
    ),
    'kpis', v_kpis
  );
end;
$$;

grant execute on function public.get_dashboard_today() to authenticated;
