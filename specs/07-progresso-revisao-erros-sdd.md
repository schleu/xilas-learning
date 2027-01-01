# 07 — Progresso por Assunto, Revisão Espaçada e Caderno de Erros (SDD)

Contrato da **Fase 8A** do Xilas Learning. Cobre as melhorias **#1** (progresso por assunto), **#2** (revisão espaçada), **#3** (caderno de erros) e **#7** (assunto na sessão). É a base de dados das specs [08](08-planejamento-dashboard-estatisticas-sdd.md) e [09](09-atividades-ux-sdd.md).

> Motivação: o usuário mantém hoje, fora do app, `estudos/bnb/progresso.json` com `status`, `estudado_em`, `revisoes[]` e `historico` por bloco do edital. Esta fase traz esse controle para dentro do banco.

---

## 1. Assunto e configuração na sessão (#7)

### 1.1 Migration `202701010001_session_assunto.sql`
```sql
alter table public.activity_sessions
  add column assunto_id uuid references public.assuntos(id) on delete set null,
  add column origem text not null default 'livre'
    check (origem in ('livre', 'assunto', 'revisao_srs', 'caderno_erros', 'refazer_erros'));

alter table public.activity_answers
  add column assunto_id uuid references public.assuntos(id) on delete set null,
  add column item_tipo text
    check (item_tipo in ('flashcard', 'flipcard', 'questao'));

create index idx_sessions_user_assunto on public.activity_sessions(user_id, assunto_id);
create index idx_answers_user_item on public.activity_answers(user_id, item_ref_id, created_at desc);
create index idx_answers_user_assunto on public.activity_answers(user_id, assunto_id);
```
- `activity_sessions.assunto_id` fica **nulo** quando a sessão mistura assuntos (ex.: Simulado, nível misto). Nesse caso, o assunto de cada resposta fica em `activity_answers.assunto_id`, copiado do item respondido.
- `config` passa a ser **obrigatoriamente preenchido** pelo front com: `{ quantidade, niveis[], embaralhar, assunto_ids[], origem_ref? }`.

### 1.2 Front
- `src/lib/sessions.ts`: `saveSession()` aceita `assuntoId`, `origem` e `config`. Cada resposta recebe `assunto_id` e `item_tipo`.
- `src/types/database.ts`: tipos regenerados (`npm run` + `supabase gen types`).

### Critérios de aceite
- **CA-SES-01:** toda sessão nova grava `config` com pelo menos `quantidade` e `niveis`.
- **CA-SES-02:** toda resposta nova grava `assunto_id` quando o item tiver assunto.
- **CA-SES-03:** as sessões antigas continuam válidas, com as colunas novas nulas ou com o valor padrão.

---

## 2. Progresso por assunto (#1)

### 2.1 Migration `202701010002_assunto_progresso.sql`
```sql
create type public.assunto_status as enum ('pendente', 'estudando', 'estudado', 'revisado');

create table public.assunto_progresso (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  assunto_id uuid not null references public.assuntos(id) on delete cascade,
  status public.assunto_status not null default 'pendente',
  estudado_em timestamptz,
  ultima_revisao_em timestamptz,
  revisoes_count integer not null default 0,
  proxima_revisao_em date,
  notas text,
  updated_at timestamptz not null default now(),
  unique (user_id, assunto_id)
);
-- RLS: user_id = auth.uid() para select/insert/update/delete
-- trigger set_updated_at
```
- Sem linha = `pendente` (criação preguiçosa via `upsert`).

### 2.2 Regras de transição
| Evento | Novo status | Efeito |
| :--- | :--- | :--- |
| Abrir o assunto no StudyWorkspace por ≥ 60 s | `estudando` (se `pendente`) | — |
| Botão **"Marcar como estudado"** | `estudado` | `estudado_em = now()`, `proxima_revisao_em = hoje + 1` |
| Concluir uma revisão (manual ou sessão com `origem='assunto'` e ≥ 70% de acertos) | `revisado` | `revisoes_count += 1`, `ultima_revisao_em = now()`, próxima revisão pelos intervalos **1, 7, 30 e 90 dias** (índice = `revisoes_count`, fixo em 90 depois disso) |
| Botão **"Desmarcar"** | `pendente` | zera as datas |

Função pura `src/features/progresso/assuntoProgress.ts` → `nextReviewDate(revisoesCount, baseDate)` e `transition(current, event)` (testadas).

### 2.3 UI
- **StudyWorkspace:** badge de status na lista de assuntos (cinza/azul/verde/roxo) e botão "Marcar como estudado" / "Registrar revisão" no cabeçalho do conteúdo.
- A barra de progresso passa a mostrar **"X de Y estudados"**. O indicador "conteúdo gerado por IA" vira um ícone secundário.
- **MateriaDetailPage e EstudoPage:** progresso da matéria (% estudado), agregado por `materia_id`.
- **ConcursoEstudoPage:** progresso agregado do concurso (todas as matérias vinculadas).

### Critérios de aceite
- **CA-PROG-01:** marcar como estudado reflete na hora (update otimista) em lista, matéria e concurso.
- **CA-PROG-02:** os intervalos de revisão seguem 1/7/30/90 dias (teste unitário).
- **CA-PROG-03:** os dados de um usuário nunca aparecem para outro (teste de RLS).

---

## 3. Revisão espaçada de itens (#2)

### 3.1 Migration `202701010003_item_review.sql`
```sql
create table public.item_review (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_ref_id uuid not null,
  item_tipo text not null check (item_tipo in ('flashcard', 'flipcard', 'questao')),
  materia_id uuid not null references public.materias(id) on delete cascade,
  assunto_id uuid references public.assuntos(id) on delete set null,
  caixa smallint not null default 1 check (caixa between 1 and 5),
  acertos_seguidos integer not null default 0,
  total_erros integer not null default 0,
  ultima_resposta_em timestamptz,
  proxima_em date not null default current_date,
  unique (user_id, item_ref_id)
);
create index idx_item_review_due on public.item_review(user_id, proxima_em);
-- RLS por user_id
```

### 3.2 Algoritmo (sistema de Leitner, 5 caixas)
- Intervalo por caixa: **1 → 1 dia, 2 → 3, 3 → 7, 4 → 14, 5 → 30**.
- Acerto (`acertou = true`, ou "dominei" no Flashcard) → `caixa = min(caixa + 1, 5)`.
- Erro (ou "revisar") → `caixa = 1`, `total_erros += 1`.
- `proxima_em = hoje + intervalo(caixa)`.
- Atualização via RPC `record_item_reviews(p_session_id uuid)` (`security definer`, valida `auth.uid()`). É chamada ao salvar a sessão e processa todas as `activity_answers` dela. Assim a regra fica num lugar só e a sessão é salva numa única transação.
- Espelho puro em TS `src/features/progresso/leitner.ts` para testes e para a exibição otimista.

### 3.3 UI — "Revisões de hoje"
- Nova rota **`/revisoes`** (item "Revisões" no menu, com badge da quantidade devida).
- Lista agrupada por matéria: `N itens devidos`, botão **"Revisar agora"**.
- A sessão de revisão reusa os motores de Flashcard/Flipcard/Quiz (hook `useActivitySession`, spec [11](11-refatoracao-testes-e2e-sdd.md)), com `origem='revisao_srs'` e itens filtrados por `proxima_em <= hoje`, no máximo 30 por sessão.
- Flashcards: "Revisar apenas os marcados" (spec 03:108) = itens com `caixa = 1`.

### Critérios de aceite
- **CA-SRS-01:** um item errado volta a ficar devido no dia seguinte.
- **CA-SRS-02:** cinco acertos seguidos levam o item à caixa 5 (30 dias).
- **CA-SRS-03:** o badge do menu mostra o total devido hoje, atualizado após cada sessão.

---

## 4. Caderno de erros (#3)

### 4.1 Dados
- View `public.v_caderno_erros` (`security_invoker = true`): última resposta por `(user_id, item_ref_id)`, onde `acertou = false`, com junção para enunciado/pergunta, matéria, assunto, resposta do usuário, gabarito e explicação.
- Um item **sai do caderno** quando a resposta mais recente dele for um acerto. Não existe exclusão manual, mas o usuário pode **"Arquivar"** (`item_review.arquivado_erro boolean default false`).

### 4.2 UI — rota `/caderno-de-erros`
- Filtros: matéria, assunto, tipo de item e período.
- Card por item: enunciado, sua resposta (vermelho), gabarito (verde), explicação em Markdown, data e nº de erros.
- Ações: **"Praticar meus erros"** (sessão com `origem='caderno_erros'`, com os filtros atuais) e "Arquivar".
- Estado vazio: "Nenhum erro pendente 🎉", com link para Atividades.

### Critérios de aceite
- **CA-ERR-01:** errar uma questão faz ela aparecer no caderno após salvar a sessão.
- **CA-ERR-02:** acertar a mesma questão depois remove ela do caderno.
- **CA-ERR-03:** "Praticar meus erros" respeita os filtros ativos.
