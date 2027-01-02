-- xilas-learning — Migration: revisão espaçada (Leitner), caderno de erros e save_completed_session atômico (Specs 07 §3-4, 09 §6, 13 §6.3)

create table if not exists public.item_review (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_ref_id uuid not null,
  item_tipo text not null check (item_tipo in ('flashcard', 'flipcard', 'questao')),
  materia_id uuid not null references public.materias(id) on delete cascade,
  assunto_id uuid references public.assuntos(id) on delete set null,
  caixa smallint not null default 1 check (caixa between 1 and 5),
  acertos_seguidos integer not null default 0 check (acertos_seguidos >= 0),
  total_erros integer not null default 0 check (total_erros >= 0),
  arquivado_erro boolean not null default false,
  ultima_resposta_em timestamptz,
  proxima_em date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  unique (user_id, item_ref_id)
);

create index if not exists idx_item_review_due
  on public.item_review(user_id, proxima_em);

create index if not exists idx_item_review_materia
  on public.item_review(user_id, materia_id);

create index if not exists idx_item_review_assunto
  on public.item_review(assunto_id);

alter table public.item_review enable row level security;

drop policy if exists "item_review_own_all" on public.item_review;
create policy "item_review_own_all" on public.item_review
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- RPC de atualização Leitner após uma sessão
create or replace function public.record_item_reviews(p_session_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_session record;
  v_ans record;
  v_existing record;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_item_tipo text;
  v_next_caixa smallint;
  v_next_streak integer;
  v_next_erros integer;
  v_interval_days integer;
  v_processed integer := 0;
begin
  if v_uid is null then
    raise exception 'Usuário não autenticado';
  end if;

  select id, user_id, materia_id, assunto_id, tipo
  into v_session
  from public.activity_sessions
  where id = p_session_id and user_id = v_uid;

  if not found then
    raise exception 'Sessão não encontrada para o usuário atual';
  end if;

  for v_ans in
    select
      a.item_ref_id,
      a.item_tipo,
      a.assunto_id,
      a.acertou,
      a.created_at
    from public.activity_answers a
    where a.session_id = p_session_id
      and a.user_id = v_uid
    order by a.ordem asc, a.created_at asc
  loop
    v_item_tipo := coalesce(
      v_ans.item_tipo,
      case v_session.tipo
        when 'flashcard' then 'flashcard'
        when 'flipcard' then 'flipcard'
        else 'questao'
      end
    );

    select id, caixa, acertos_seguidos, total_erros
    into v_existing
    from public.item_review
    where user_id = v_uid and item_ref_id = v_ans.item_ref_id;

    if not found then
      if v_ans.acertou then
        v_next_caixa := 2;
        v_next_streak := 1;
        v_next_erros := 0;
      else
        v_next_caixa := 1;
        v_next_streak := 0;
        v_next_erros := 1;
      end if;
    else
      if v_ans.acertou then
        v_next_caixa := least(5, v_existing.caixa + 1)::smallint;
        v_next_streak := v_existing.acertos_seguidos + 1;
        v_next_erros := v_existing.total_erros;
      else
        v_next_caixa := 1::smallint;
        v_next_streak := 0;
        v_next_erros := v_existing.total_erros + 1;
      end if;
    end if;

    v_interval_days := case v_next_caixa
      when 1 then 1
      when 2 then 3
      when 3 then 7
      when 4 then 14
      else 30
    end;

    insert into public.item_review (
      user_id,
      item_ref_id,
      item_tipo,
      materia_id,
      assunto_id,
      caixa,
      acertos_seguidos,
      total_erros,
      arquivado_erro,
      ultima_resposta_em,
      proxima_em
    )
    values (
      v_uid,
      v_ans.item_ref_id,
      v_item_tipo,
      coalesce(
        (select m.id from public.materias m join public.assuntos s on s.materia_id = m.id where s.id = coalesce(v_ans.assunto_id, v_session.assunto_id) limit 1),
        v_session.materia_id
      ),
      coalesce(v_ans.assunto_id, v_session.assunto_id),
      v_next_caixa,
      v_next_streak,
      v_next_erros,
      false,
      coalesce(v_ans.created_at, now()),
      v_today + v_interval_days
    )
    on conflict (user_id, item_ref_id) do update
      set item_tipo = excluded.item_tipo,
          materia_id = excluded.materia_id,
          assunto_id = coalesce(excluded.assunto_id, public.item_review.assunto_id),
          caixa = excluded.caixa,
          acertos_seguidos = excluded.acertos_seguidos,
          total_erros = excluded.total_erros,
          arquivado_erro = false,
          ultima_resposta_em = excluded.ultima_resposta_em,
          proxima_em = excluded.proxima_em;

    v_processed := v_processed + 1;
  end loop;

  return v_processed;
end;
$$;

grant execute on function public.record_item_reviews(uuid) to authenticated;

-- RPC atômica e idempotente para salvar sessão + respostas + atualizar Leitner
create or replace function public.save_completed_session(
  p_session jsonb,
  p_answers jsonb default '[]'::jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_session_id uuid;
  v_existing_owner uuid;
  v_encerrada_em timestamptz;
begin
  if v_uid is null then
    raise exception 'Usuário não autenticado';
  end if;

  v_session_id := coalesce(
    nullif(p_session ->> 'id', '')::uuid,
    gen_random_uuid()
  );

  select user_id into v_existing_owner
  from public.activity_sessions
  where id = v_session_id;

  if found then
    if v_existing_owner = v_uid then
      return v_session_id;
    end if;
    raise exception 'Identificador de sessão já utilizado';
  end if;

  v_encerrada_em := coalesce(
    nullif(p_session ->> 'encerrada_em', '')::timestamptz,
    now()
  );

  insert into public.activity_sessions (
    id,
    user_id,
    materia_id,
    assunto_id,
    tipo,
    nivel,
    pontuacao_modo,
    origem,
    config,
    total_itens,
    itens_respondidos,
    total_acertos,
    pontuacao_total,
    duracao_segundos,
    encerramento_motivo,
    encerrada_em
  )
  values (
    v_session_id,
    v_uid,
    (p_session ->> 'materia_id')::uuid,
    nullif(p_session ->> 'assunto_id', '')::uuid,
    (p_session ->> 'tipo')::public.atividade_tipo,
    (p_session ->> 'nivel')::public.atividade_nivel,
    (p_session ->> 'pontuacao_modo')::public.pontuacao_modo,
    coalesce(nullif(p_session ->> 'origem', ''), 'livre'),
    coalesce(p_session -> 'config', '{}'::jsonb),
    greatest(0, coalesce((p_session ->> 'total_itens')::integer, 0)),
    greatest(0, coalesce((p_session ->> 'itens_respondidos')::integer, 0)),
    greatest(0, coalesce((p_session ->> 'total_acertos')::integer, 0)),
    greatest(0, coalesce((p_session ->> 'pontuacao_total')::integer, 0)),
    greatest(0, coalesce(round((p_session ->> 'duracao_segundos')::numeric)::integer, 0)),
    coalesce(
      nullif(p_session ->> 'encerramento_motivo', '')::public.sessao_encerramento_motivo,
      'concluido'::public.sessao_encerramento_motivo
    ),
    v_encerrada_em
  );

  if p_answers is not null and jsonb_typeof(p_answers) = 'array' and jsonb_array_length(p_answers) > 0 then
    insert into public.activity_answers (
      session_id,
      user_id,
      item_ref_id,
      assunto_id,
      item_tipo,
      ordem,
      resposta_usuario,
      acertou,
      score_percentual,
      tempo_gasto_ms,
      pontos_ganhos,
      ai_feedback
    )
    select
      v_session_id,
      v_uid,
      (ans ->> 'item_ref_id')::uuid,
      nullif(ans ->> 'assunto_id', '')::uuid,
      nullif(ans ->> 'item_tipo', ''),
      coalesce((ans ->> 'ordem')::integer, ord::integer - 1),
      ans ->> 'resposta_usuario',
      coalesce((ans ->> 'acertou')::boolean, false),
      nullif(ans ->> 'score_percentual', '')::numeric,
      nullif(ans ->> 'tempo_gasto_ms', '')::integer,
      greatest(0, coalesce((ans ->> 'pontos_ganhos')::integer, 0)),
      ans ->> 'ai_feedback'
    from jsonb_array_elements(p_answers) with ordinality as t(ans, ord);

    perform public.record_item_reviews(v_session_id);
  end if;

  return v_session_id;
end;
$$;

grant execute on function public.save_completed_session(jsonb, jsonb) to authenticated;

-- View do Caderno de Erros (security_invoker = true)
drop view if exists public.v_caderno_erros;
create view public.v_caderno_erros
with (security_invoker = true)
as
with latest_answers as (
  select distinct on (a.user_id, a.item_ref_id)
    a.id as answer_id,
    a.user_id,
    a.session_id,
    a.item_ref_id,
    a.assunto_id as answer_assunto_id,
    a.item_tipo as answer_item_tipo,
    a.resposta_usuario,
    a.acertou,
    a.ai_feedback,
    a.created_at as ultima_resposta_em,
    s.materia_id as session_materia_id,
    s.tipo as session_tipo,
    s.nivel as session_nivel
  from public.activity_answers a
  join public.activity_sessions s on s.id = a.session_id
  order by a.user_id, a.item_ref_id, a.created_at desc, a.id desc
)
select
  la.answer_id,
  la.user_id,
  la.item_ref_id,
  coalesce(
    la.answer_item_tipo,
    ir.item_tipo,
    case la.session_tipo
      when 'flashcard' then 'flashcard'
      when 'flipcard' then 'flipcard'
      else 'questao'
    end
  ) as item_tipo,
  coalesce(q.materia_id, fl.materia_id, fc.materia_id, ir.materia_id, la.session_materia_id) as materia_id,
  m.nome as materia_nome,
  m.cor as materia_cor,
  coalesce(q.assunto_id, fl.assunto_id, fc.assunto_id, la.answer_assunto_id, ir.assunto_id) as assunto_id,
  ass.titulo as assunto_titulo,
  coalesce(q.nivel, fl.nivel, fc.nivel, la.session_nivel) as nivel,
  coalesce(
    q.enunciado,
    fl.pergunta,
    case when fc.id is not null then coalesce(ass.titulo, 'Flashcard') else 'Item' end
  ) as enunciado,
  la.resposta_usuario,
  coalesce(
    q.resposta_esperada,
    case
      when q.gabarito_opcao is not null then
        case
          when q.tipo = 'certo_errado' then
            case when q.gabarito_opcao = 'c' then 'Certo' else 'Errado' end
          else upper(q.gabarito_opcao::text) || coalesce(') ' || (q.alternativas ->> q.gabarito_opcao::text), '')
        end
      else null
    end,
    fl.resposta,
    case when fc.topicos is not null then array_to_string(fc.topicos, ' • ') else null end
  ) as gabarito,
  coalesce(la.ai_feedback, q.explicacao) as explicacao,
  coalesce(ir.total_erros, 1) as total_erros,
  coalesce(ir.caixa, 1::smallint) as caixa,
  la.ultima_resposta_em
from latest_answers la
left join public.item_review ir
  on ir.user_id = la.user_id and ir.item_ref_id = la.item_ref_id
left join public.questoes q on q.id = la.item_ref_id
left join public.flipcards fl on fl.id = la.item_ref_id
left join public.flashcards fc on fc.id = la.item_ref_id
left join public.materias m
  on m.id = coalesce(q.materia_id, fl.materia_id, fc.materia_id, ir.materia_id, la.session_materia_id)
left join public.assuntos ass
  on ass.id = coalesce(q.assunto_id, fl.assunto_id, fc.assunto_id, la.answer_assunto_id, ir.assunto_id)
where la.acertou = false
  and coalesce(ir.arquivado_erro, false) = false;
