# Spec 12 — Catálogo de Conteúdo Geral (Modo Estudante)

## 1. Objetivo e Motivação
O conteúdo de estudo (`concursos`, `conteudos_programaticos`, `materias`, `assuntos`, `flashcards`, `flipcards` e `questoes`) deixa de ser vinculado a um único usuário e passa a ser um **catálogo geral compartilhado**, inserido e mantido exclusivamente por outra aplicação (via `service_role`).

Este aplicativo passa a atender **apenas estudantes** (sem papel de admin): todos os usuários autenticados podem ler o catálogo, praticar atividades e acompanhar seu próprio progresso, sem permissão de criação, edição ou exclusão sobre o catálogo.

## 2. Banco de Dados e RLS (`supabase/migrations/202612100001_shared_content_catalog.sql`)

### 2.1 Tabelas do Catálogo Geral (somente leitura para `authenticated`)
- `concursos`: removidas `user_id` e `inscricao_feita`.
- `conteudos_programaticos`: removidas `user_id` e `concluido`.
- `materias`: removida `user_id`.
- `assuntos`: removida `user_id`.
- `flashcards`: removida `user_id`.
- `flipcards`: removida `user_id`.
- `questoes`: removida `user_id`.

Policies RLS nas 7 tabelas: apenas `FOR SELECT TO authenticated USING (true)`. Nenhuma policy de `INSERT`, `UPDATE` ou `DELETE` para `authenticated` ou `anon`.

### 2.2 Novas Tabelas de Estado Pessoal
- `public.user_concursos` (`user_id`, `concurso_id`, `inscricao_feita`, `created_at`, `updated_at`, PK `(user_id, concurso_id)`).
- `public.user_conteudo_progress` (`user_id`, `conteudo_id`, `concluido`, `updated_at`, PK `(user_id, conteudo_id)`).

Ambas com `ON DELETE CASCADE` para `profiles(id)` e para o item do catálogo, e RLS `FOR ALL TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id)`.

Os dados existentes de `inscricao_feita = true` e `concluido = true` são migrados antes do `DROP COLUMN`.

### 2.3 Dados Pessoais Inalterados
`profiles`, `activity_sessions` e `activity_answers` permanecem privados por `user_id`, alimentando Dashboard, Evolução Pessoal e Ranking Global. Excluir a conta do estudante não afeta o catálogo geral.

## 3. Alterações no Frontend
- **Camada de dados:** adicionados `src/data/userConcursos.ts` e `src/data/userConteudoProgress.ts`; removidas funções de escrita em `materias.ts`, `assuntos.ts` e `itens.ts`.
- **Rotas removidas:** `/concursos/novo` e `/concursos/:concursoSlug/editar`.
- **Telas simplificadas para leitura + prática + progresso pessoal:** `DashboardPage`, `ConcursosPage`, `ConcursoDetailPage`, `ConcursoConteudosCard`, `ConcursoEstudoPage`, `EstudoPage`, `MateriaDetailPage`, `MateriaEstudoPage`, `StudyWorkspace`.
- **Configurações simplificada:** mantém apenas a escolha da LLM para `evaluate_written` (correção do Quiz Escrito).
- **Perfil (Zona de Perigo):** texto atualizado esclarecendo que apenas dados pessoais são removidos.

## 4. Arquivos e Edge Functions Removidos
Os arquivos legados de criação/curadoria foram preservados no histórico Git antes da remoção (branch `feat/conteudo-geral`, merge `--no-ff` em `main`):
- Edge Functions removidas: `scrape-concurso`, `generate-study-content`, `generate-activity-content`, `extract-pdf-questions`.
- Frontend/testes removidos: `ConcursoFormPage.tsx`, `EditMateriaModal.tsx`, `ImportPdfQuestionsModal.tsx`, `parseAssuntosList.ts`, `pdfSectionHeuristic.ts`, `tests/parseAssuntosList.test.ts`, `tests/pdfSectionHeuristic.test.ts`.
