# 01 — Esquema de Banco de Dados (Supabase / PostgreSQL)

## 1. Visão Geral das Entidades

```mermaid
erDiagram
    profiles ||--o{ concursos : possui
    profiles ||--o{ materias : possui
    profiles ||--o{ activity_sessions : realiza
    concursos ||--o{ conteudos_programaticos : contem
    concursos ||--o{ materias : vincula
    materias ||--o{ assuntos : contem
    materias ||--o{ questoes : agrupa
    materias ||--o{ activity_sessions : avalia
    assuntos ||--o{ flashcards : gera
    assuntos ||--o{ flipcards : gera
    assuntos ||--o{ questoes : detalha
    activity_sessions ||--o{ activity_answers : registra
```

## 2. Tipos Enumerados (ENUMs)

```sql
create type conteudo_tipo as enum ('geral', 'especifico');

create type atividade_nivel as enum (
  'iniciante',      -- nível 1 (multiplicador 1.0x)
  'intermediario',  -- nível 2 (multiplicador 1.5x)
  'avancado',       -- nível 3 (multiplicador 2.0x)
  'especialista'    -- nível 4 (multiplicador 3.0x)
);

create type atividade_tipo as enum (
  'flashcard',
  'flipcard',
  'quiz',
  'quiz_escrito',
  'simulado'
);

create type pontuacao_modo as enum (
  'com_tempo',
  'sem_tempo'
);

create type questao_tipo as enum (
  'multipla_escolha',
  'escrita'
);

create type sessao_encerramento_motivo as enum (
  'concluido',
  'tempo_esgotado',
  'saida_janela',
  'abandonado'
);
```

## 3. Tabelas

### 3.1 `profiles`
Estende `auth.users` com dados públicos de gamificação e preferências do usuário.

| Coluna | Tipo | Restrições | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE` | Mesmo UUID do Supabase Auth |
| `display_name` | `text` | `NOT NULL` | Nome exibido no app e no ranking |
| `avatar_url` | `text` | `NULL` | URL do avatar |
| `show_in_global_ranking` | `boolean` | `NOT NULL DEFAULT true` | Controla visibilidade no ranking global |
| `enabled_activities` | `atividade_tipo[]` | `NOT NULL DEFAULT '{flashcard,flipcard,quiz,quiz_escrito,simulado}'` | Lista de atividades que o usuário escolheu jogar no Perfil |
| `llm_preferences` | `jsonb` | `NOT NULL DEFAULT '{}'::jsonb` | Mapa de LLM escolhida por função (`scrape_concurso`, `extract_concurso_pdf`, `generate_activity`, `generate_questions`, `evaluate_written`, `extract_questions_pdf`) |
| `total_points` | `integer` | `NOT NULL DEFAULT 0` | Cache incremental da pontuação total |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Data de criação |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Última atualização |

> Trigger `handle_new_user` em `auth.users` cria automaticamente o registro em `profiles`.

---

### 3.2 `concursos`
Armazena concursos adicionados manualmente ou via scraping com IA.

| Coluna | Tipo | Restrições | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Identificador |
| `user_id` | `uuid` | `NOT NULL REFERENCES profiles(id) ON DELETE CASCADE` | Proprietário |
| `titulo` | `text` | `NOT NULL` | Nome curto / órgão do concurso |
| `descricao` | `text` | `NOT NULL DEFAULT ''` | Descrição detalhada do concurso |
| `valor` | `numeric(10,2)` | `NULL` | Taxa de inscrição (R$) |
| `data_prova` | `date` | `NULL` | Data prevista da prova |
| `horario_prova` | `text` | `NULL` | Horário da prova (ex.: `13:00 às 18:00`, extraído de trechos por extenso como "será realizada") |
| `tempo_prova` | `text` | `NULL` | Tempo/duração para realização da prova (ex.: `4h30`, `5 horas`) |
| `data_inscricao_inicio` | `date` | `NULL` | Início das inscrições |
| `data_inscricao_fim` | `date` | `NULL` | Prazo final das inscrições (Data de inscrição) |
| `inscricao_feita` | `boolean` | `NOT NULL DEFAULT false` | Indica se o usuário já realizou a inscrição |
| `edital_url` | `text` | `NULL` | Link ou referência do edital |
| `edital_resumo` | `text` | `NULL` | Texto/notas adicionais sobre o edital |
| `criterios_desempate` | `text` | `NULL` | Critérios de desempate extraídos do edital |
| `banca_examinadora` | `text` | `NULL` | Nome da banca (ex.: Cebraspe, FGV, FCC) |
| `source_url` | `text` | `NULL` | Link original informado para o scraping via IA |
| `scraped_metadata` | `jsonb` | `NULL` | Payload bruto/auditável retornado pela IA |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Criação |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Atualização |

---

### 3.3 `conteudos_programaticos`
Itens do conteúdo programático de um concurso, separados em **Geral** e **Específico**.

| Coluna | Tipo | Restrições | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Identificador |
| `concurso_id` | `uuid` | `NOT NULL REFERENCES concursos(id) ON DELETE CASCADE` | Concurso dono |
| `user_id` | `uuid` | `NOT NULL REFERENCES profiles(id) ON DELETE CASCADE` | Proprietário (simplifica RLS) |
| `tipo` | `conteudo_tipo` | `NOT NULL` | `'geral'` ou `'especifico'` |
| `titulo` | `text` | `NOT NULL` | Nome do tópico ou disciplina do edital |
| `descricao` | `text` | `NULL` | Detalhamento do conteúdo |
| `materia_id` | `uuid` | `NULL REFERENCES materias(id) ON DELETE SET NULL` | Vínculo opcional com matéria de estudo |
| `concluido` | `boolean` | `NOT NULL DEFAULT false` | Checklist de progresso no edital |
| `ordem` | `integer` | `NOT NULL DEFAULT 0` | Ordenação na lista |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Criação |

---

### 3.4 `materias`
Matérias de estudo do usuário (ex.: Direito Constitucional, Português, Raciocínio Lógico).

| Coluna | Tipo | Restrições | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Identificador |
| `user_id` | `uuid` | `NOT NULL REFERENCES profiles(id) ON DELETE CASCADE` | Proprietário |
| `concurso_id` | `uuid` | `NULL REFERENCES concursos(id) ON DELETE SET NULL` | Concurso opcional ao qual está vinculada |
| `nome` | `text` | `NOT NULL` | Nome da matéria |
| `descricao` | `text` | `NULL` | Descrição opcional |
| `cor` | `text` | `NOT NULL DEFAULT '#3b82f6'` | Cor para badges e gráficos |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Criação |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Atualização |

---

### 3.5 `assuntos`
Assuntos vinculados a uma matéria.

| Coluna | Tipo | Restrições | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Identificador |
| `materia_id` | `uuid` | `NOT NULL REFERENCES materias(id) ON DELETE CASCADE` | Matéria pai |
| `user_id` | `uuid` | `NOT NULL REFERENCES profiles(id) ON DELETE CASCADE` | Proprietário |
| `titulo` | `text` | `NOT NULL` | Título do assunto |
| `descricao` | `text` | `NOT NULL DEFAULT ''` | Descrição / resumo de estudo |
| `ordem` | `integer` | `NOT NULL DEFAULT 0` | Ordenação |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Criação |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Atualização |

---

### 3.6 `flashcards`
Cartões de revisão rápida com assunto e tópicos em poucas palavras.

| Coluna | Tipo | Restrições | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Identificador |
| `user_id` | `uuid` | `NOT NULL REFERENCES profiles(id) ON DELETE CASCADE` | Proprietário |
| `materia_id` | `uuid` | `NOT NULL REFERENCES materias(id) ON DELETE CASCADE` | Matéria |
| `assunto_id` | `uuid` | `NOT NULL REFERENCES assuntos(id) ON DELETE CASCADE` | Assunto do flashcard |
| `nivel` | `atividade_nivel` | `NOT NULL DEFAULT 'iniciante'` | Nível de dificuldade |
| `topicos` | `text[]` | `NOT NULL` | Lista de tópicos curtos (poucas palavras por item) |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Criação |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Atualização |

---

### 3.7 `flipcards`
Cartões frente-e-verso com pergunta e resposta.

| Coluna | Tipo | Restrições | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Identificador |
| `user_id` | `uuid` | `NOT NULL REFERENCES profiles(id) ON DELETE CASCADE` | Proprietário |
| `materia_id` | `uuid` | `NOT NULL REFERENCES materias(id) ON DELETE CASCADE` | Matéria |
| `assunto_id` | `uuid` | `NULL REFERENCES assuntos(id) ON DELETE SET NULL` | Assunto opcional |
| `nivel` | `atividade_nivel` | `NOT NULL DEFAULT 'iniciante'` | Nível de dificuldade |
| `pergunta` | `text` | `NOT NULL` | Frente do cartão |
| `resposta` | `text` | `NOT NULL` | Verso do cartão |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Criação |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Atualização |

---

### 3.8 `questoes`
Banco de questões para **Quiz** (5 opções a–e), **Quiz Escrito** e **Simulado**.

| Coluna | Tipo | Restrições | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Identificador |
| `user_id` | `uuid` | `NOT NULL REFERENCES profiles(id) ON DELETE CASCADE` | Proprietário |
| `materia_id` | `uuid` | `NOT NULL REFERENCES materias(id) ON DELETE CASCADE` | Matéria |
| `assunto_id` | `uuid` | `NULL REFERENCES assuntos(id) ON DELETE SET NULL` | Assunto opcional |
| `tipo` | `questao_tipo` | `NOT NULL` | `'multipla_escolha'` ou `'escrita'` |
| `nivel` | `atividade_nivel` | `NOT NULL DEFAULT 'iniciante'` | Nível de dificuldade |
| `enunciado` | `text` | `NOT NULL` | Pergunta |
| `alternativas` | `jsonb` | `NULL` | Para `multipla_escolha`: `{"a":"...","b":"...","c":"...","d":"...","e":"..."}` |
| `gabarito_opcao` | `char(1)` | `NULL CHECK (gabarito_opcao IN ('a','b','c','d','e'))` | Alternativa correta (`multipla_escolha`) |
| `resposta_esperada` | `text` | `NULL` | Resposta de referência / critérios (`escrita`) |
| `explicacao` | `text` | `NULL` | Comentário da questão exibido após resposta |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Criação |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Atualização |

> **Constraint de integridade:** se `tipo = 'multipla_escolha'`, `alternativas` deve conter as chaves `a, b, c, d, e` e `gabarito_opcao IS NOT NULL`. Se `tipo = 'escrita'`, `resposta_esperada IS NOT NULL`.

---

### 3.9 `activity_sessions`
Registra cada sessão de atividade executada pelo usuário (fonte de verdade da tela de encerramento e da gamificação).

| Coluna | Tipo | Restrições | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Identificador |
| `user_id` | `uuid` | `NOT NULL REFERENCES profiles(id) ON DELETE CASCADE` | Usuário |
| `materia_id` | `uuid` | `NOT NULL REFERENCES materias(id) ON DELETE CASCADE` | Matéria informada |
| `tipo` | `atividade_tipo` | `NOT NULL` | Tipo da atividade |
| `nivel` | `atividade_nivel` | `NOT NULL` | Nível selecionado |
| `pontuacao_modo` | `pontuacao_modo` | `NOT NULL` | `'com_tempo'` ou `'sem_tempo'` |
| `config` | `jsonb` | `NOT NULL DEFAULT '{}'` | Configurações da sessão (ex.: `autoFlip`, `flipSeconds`, `totalQuestions`, `durationMinutes`) |
| `total_itens` | `integer` | `NOT NULL DEFAULT 0` | Quantidade total de cards/questões |
| `itens_respondidos` | `integer` | `NOT NULL DEFAULT 0` | Quantidade respondida antes do encerramento |
| `total_acertos` | `integer` | `NOT NULL DEFAULT 0` | Quantidade de acertos exibida na tela de encerramento |
| `pontuacao_total` | `integer` | `NOT NULL DEFAULT 0` | Pontuação total obtida na sessão |
| `duracao_segundos` | `integer` | `NOT NULL DEFAULT 0` | Tempo efetivo da sessão |
| `encerramento_motivo` | `sessao_encerramento_motivo` | `NULL` | Motivo do término (`concluido`, `tempo_esgotado`, `saida_janela`, `abandonado`) |
| `iniciada_em` | `timestamptz` | `NOT NULL DEFAULT now()` | Início |
| `encerrada_em` | `timestamptz` | `NULL` | Fim |

---

### 3.10 `activity_answers`
Detalha cada item respondido dentro de uma `activity_session`.

| Coluna | Tipo | Restrições | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Identificador |
| `session_id` | `uuid` | `NOT NULL REFERENCES activity_sessions(id) ON DELETE CASCADE` | Sessão |
| `user_id` | `uuid` | `NOT NULL REFERENCES profiles(id) ON DELETE CASCADE` | Usuário |
| `item_ref_id` | `uuid` | `NOT NULL` | ID do flashcard, flipcard ou questão |
| `ordem` | `integer` | `NOT NULL` | Posição na sessão |
| `resposta_usuario` | `text` | `NULL` | Opção marcada (`a`-`e`), texto escrito ou marcação de domínio |
| `acertou` | `boolean` | `NOT NULL DEFAULT false` | Se contabiliza como acerto |
| `score_percentual` | `numeric(5,2)` | `NULL` | 0–100 (usado no Quiz Escrito para nota parcial/completa) |
| `tempo_gasto_ms` | `integer` | `NULL` | Tempo gasto no item (para cálculo com tempo) |
| `pontos_ganhos` | `integer` | `NOT NULL DEFAULT 0` | Pontuação ganha no item |
| `ai_feedback` | `text` | `NULL` | Feedback da IA (Quiz Escrito) |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Registro |

## 4. Views e RPCs de Gamificação

### 4.1 Ranking Global (`rpc: get_global_ranking(p_limit int, p_period text)`)
- Executa com `SECURITY DEFINER` (com `search_path = public`) para agregar pontuações entre usuários sem expor sessões individuais.
- Filtra apenas `profiles.show_in_global_ranking = true`.
- Suporta `p_period`: `'all_time' | 'monthly' | 'weekly'`.
- Retorna: `rank_position`, `user_id`, `display_name`, `avatar_url`, `total_points`, `total_sessions`, `accuracy_rate`, `is_current_user`.

### 4.2 Evolução Pessoal (`rpc: get_personal_performance(p_materia_id uuid default null)`)
- Executa para `auth.uid()`.
- Retorna métricas agregadas por matéria, por tipo de atividade, por nível e série temporal (últimos 30 dias): total de acertos, taxa de acerto (%), pontos acumulados e histórico recente de sessões.

## 5. Políticas de Segurança (RLS)

1. **RLS habilitada em todas as tabelas.**
2. **Tabelas privadas do usuário** (`concursos`, `conteudos_programaticos`, `materias`, `assuntos`, `flashcards`, `flipcards`, `questoes`, `activity_sessions`, `activity_answers`):
   - `SELECT`, `INSERT`, `UPDATE`, `DELETE`: permitidos apenas quando `auth.uid() = user_id`.
3. **`profiles`:**
   - `SELECT`, `UPDATE`: permitidos apenas para o próprio usuário (`auth.uid() = id`).
   - Dados públicos de ranking são servidos exclusivamente via RPC `get_global_ranking`.

## 6. Índices Recomendados

- `idx_concursos_user_data_prova` em `concursos(user_id, data_prova)`
- `idx_conteudos_concurso_tipo` em `conteudos_programaticos(concurso_id, tipo, ordem)`
- `idx_materias_user` em `materias(user_id)`
- `idx_assuntos_materia` em `assuntos(materia_id, ordem)`
- `idx_questoes_materia_tipo_nivel` em `questoes(user_id, materia_id, tipo, nivel)`
- `idx_sessions_user_encerrada` em `activity_sessions(user_id, encerrada_em DESC)`
- `idx_answers_session` em `activity_answers(session_id, ordem)`
