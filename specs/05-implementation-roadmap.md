# 05 — Roadmap de Implementação (SDD)

A implementação foi executada em **fases incrementais**, validadas contra as especificações SDD em `specs/`.

## Fase 0 — Fundação do Repositório e Ambiente
- [x] Inicializar projeto React + TypeScript + Vite (`xilas-learning`).
- [x] Configurar Tailwind CSS, `shadcn/ui`, `lucide-react`, React Router, TanStack Query, React Hook Form + Zod e Vitest.
- [x] Configurar estrutura Supabase (`supabase/config.toml`, cliente `src/lib/supabase.ts`, `.env.example`, CLI `supabase` em `devDependencies` e scripts `db:*`, `secrets:push`, `functions:deploy` no `package.json`).
- [x] Criar `AppShell` (layout responsivo, tema claro/escuro) e fluxo de autenticação (Supabase Auth).

## Fase 1 — Banco de Dados, RLS e Motor de Pontuação
- [x] Criar migration SQL [`supabase/migrations/202612070001_initial_schema.sql`](../supabase/migrations/202612070001_initial_schema.sql) conforme [`specs/01-database-schema.md`](01-database-schema.md) (ENUMs, tabelas, triggers, índices, RLS e RPCs de ranking/performance).
- [x] Definir tipos TypeScript alinhados ao schema em `src/types/database.ts`.
- [x] Implementar módulo puro `src/features/atividades/shared/scoring.ts` conforme [`specs/03-features-and-rules.md`](03-features-and-rules.md).
- [x] Escrever testes unitários (`tests/scoring.test.ts`) cobrindo multiplicadores de nível, pontuação `sem_tempo`, decaimento `com_tempo` (incluindo piso de 30%), Simulado (`sem_tempo`) e pontuação parcial de Quiz Escrito.

## Fase 2 — Camada Agnóstica de IA e Edge Functions
- [x] Implementar `supabase/functions/_shared/ai/` com padrão `LLM_PRIMARY_*` + `LLM_FALLBACK_*`, `ChainedAIProvider`, adaptadores `gemini`, `openai`/`openai_compatible` e `anthropic`, e rede de segurança OpenRouter (`openrouter/free` e modelos gratuitos ativos).
- [x] Implementar Edge Function `scrape-concurso` com validação anti-SSRF, suporte a HTML e **PDFs de edital (`unpdf`)** e extração estruturada.
- [x] Implementar Edge Function `evaluate-written-answer`.
- [x] Implementar Edge Function `generate-activity-content`.
- [x] Sincronizar secrets e publicar as 3 Edge Functions no Supabase (`opziientcogefbivmdob`).

## Fase 3 — Módulos de Concursos e Estudo
- [x] Implementar CRUD de Concursos (Descrição, Valor, Datas, Inscrição feita?, Edital, Banca, Conteúdos Programáticos Geral/Específico).
- [x] Integrar fluxo de importação via link (`scrape-concurso`) com revisão antes de salvar, fallback manual e exibição de erro detalhado.
- [x] Implementar CRUD de Matérias e Assuntos (Título e Descrição) + atalho de conversão de Conteúdo Programático → Matéria.
- [x] Implementar gestão de itens de estudo (Flashcards, Flipcards e Questões a–e / escritas) com criação manual e geração assistida por IA.

## Fase 4 — Atividades Interativas
- [x] Construir componentes compartilhados: `ActivitySetupCard` (Matéria + Nível obrigatórios) e `ActivitySummaryScreen` (Tela de Encerramento com quantidade de acertos).
- [x] Implementar **Flashcards** (Assunto + Tópicos poucas palavras).
- [x] Implementar **Flipcards** (Frente/Verso + giro automático habilitável/desabilitável + Aba de Configuração de tempo do giro).
- [x] Implementar **Quiz** (1 pergunta, 5 opções `a`–`e`, pontuação com/sem tempo).
- [x] Implementar **Quiz Escrito** (1 pergunta, resposta escrita, correção via Edge Function, pontuação com/sem tempo).
- [x] Implementar **Simulado** (conjunto de quizzes, config de quantidade e tempo fixo, detecção de saída da janela com encerramento imediato e pontuação `sem_tempo`).

## Fase 5 — Gamificação, Ranking e Dashboard
- [x] Implementar tela de **Ranking Global** (Geral/Mês/Semana + privacidade no perfil) e **Evolução Pessoal** (métricas por matéria e nível).
- [x] Implementar Dashboard inicial com próximos concursos, prazos de inscrição e resumo de desempenho.

## Fase 6 — Verificação Final e Qualidade
- [x] Validar `npm run typecheck`, `npm test` (6/6 passando) e `npm run build`.
- [x] Verificar critérios de aceite `CA-01` a `CA-06` da [`specs/03-features-and-rules.md`](03-features-and-rules.md).
- [x] Atualizar documentação SDD e `README.md`.

## Fase 7 — Evoluções v2 ([`specs/06-v2-enhancements-sdd.md`](06-v2-enhancements-sdd.md))
- [x] **7.1 Banco de Dados:** criar migration adicionando `enabled_activities` e `llm_preferences` em `profiles` e atualizar `src/types/database.ts`.
- [x] **7.2 Menu Lateral & Identidade:** criar `XilasLogo` SVG, atualizar título para `Xilas Learning`, fixar altura da sidebar (`h-screen sticky top-0`) e implementar modo recolhido (apenas ícones com tooltip).
- [x] **7.3 Perfil & Atividades:** seletor de atividades habilitadas no Perfil; `SearchableSelect` de Matéria com busca e desativação de matérias e níveis sem itens/questões em `ActivitySetupCard` e `SimuladoPage`.
- [x] **7.4 Estudo — Matérias:** renomear aba para `Importar`, altura fixa no card de adição, quebra fluida de Concurso/Cor, card de matéria clicável sem botão interno exibindo qtd de assuntos e qtd total de atividades.
- [x] **7.5 Estudo — Assuntos e Banco:** tabelas com Editar/Excluir nas abas `Flashcards`/`Flipcards`/`Questões`, modais para Importar PDF e Config de IA, e Card de Assunto com tabela (`Jogar`, `Atividade`, `Nível`, `Quantidade`, `Gerar novo`).
- [x] **7.6 Concurso (Anti-Duplicidade):** verificar URL/PDF já cadastrado antes de executar o scrape em `ConcursoFormPage`.
- [x] **7.7 LLMs e Configurações:** adicionar envs do Gemini/Groq/OpenRouter/DeepSeek em `.env.example` e `_shared/ai/factory.ts`, criar Edge Function `list-llm-providers`, roteamento `createAIProviderForTask` nas Edge Functions e tela `/configuracoes`.
- [x] **7.8 Extração PDF Inteligente:** aprimorar `extract-pdf-questions` para detecção híbrida (heurística + fallback IA) de matéria e assunto (com chunking para provas completas) e validar contra os layouts das provas de referência.
- [x] **7.9 Verificação v2:** `npm run typecheck`, `npm test` (13/13 passando), `npm run build` e conferência de `CA-07` a `CA-14`.

## Manutenção e Deploy (Vercel)
- [x] Configurar fallback SPA em `vercel.json` (`rewrites` → `/index.html`) para suportar acesso direto (deep links) e reload em rotas client-side como `/estudo`, conforme [`specs/00-overview-and-architecture.md`](00-overview-and-architecture.md) e [`specs/04-ui-ux-and-routes.md`](04-ui-ux-and-routes.md).
- [x] Corrigir fluxo de saída (Logout / botão `Sair`) no desktop e mobile com fallback local resiliente (`src/features/auth/signOut.ts`, `AuthContext.tsx`, `AppShell.tsx`), testes unitários (`tests/signOut.test.ts`) e verificação de `CA-AUTH-01`, conforme [`specs/04-ui-ux-and-routes.md`](04-ui-ux-and-routes.md) §2.2.
- [x] Adicionar opção de visualizar/ocultar senha em todos os campos de senha via componente reutilizável `PasswordInput` (`src/components/ui/password-input.tsx`), aplicado em `src/features/auth/LoginPage.tsx`, conforme [`specs/04-ui-ux-and-routes.md`](04-ui-ux-and-routes.md) §2.3 (`CA-AUTH-02`).

## Fase 8 — Evoluções v3 (Progresso, Planejamento, UX e Qualidade)

Ordem recomendada de execução: **8.1** (base técnica e testes) → **8.2** → **8.3** → **8.4** → **8.5** → **8.6**.

### 8.1 Base Técnica, Refatoração e Infra de Testes ([`specs/11-refatoracao-testes-e2e-sdd.md`](11-refatoracao-testes-e2e-sdd.md))
- [x] Instalar `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`, cobertura v8 no Vitest, `@playwright/test` (`chromium-desktop` + `mobile`) e `@axe-core/playwright` (`msw` pendente para fase futura).
- [x] Criar `supabase/seed.sql` para testes E2E e adaptador mock de IA (`_shared/ai/mock.adapter.ts`) quando `LLM_PRIMARY_BASE_URL=mock`.
- [x] Criar camada `src/data/` (`materias.ts`, `assuntos.ts`, `itens.ts`, `sessions.ts`) e `queryKeys.ts` centralizado *(`progresso.ts` entra na Fase 8.2)*.
- [ ] Criar `useActivitySession`, `ActivityLayout`, `useCountdown`, `useStopwatch`, `useActivityHotkeys` e `shuffle.ts`, migrando as 5 atividades para adapters.
- [ ] Quebrar arquivos gigantes (`MateriaDetailPage`, `StudyWorkspace`, `ConcursoFormPage`, `SimuladoPage`) respeitando meta ≤ 400 linhas e ≤ 8 `useState`.
- [x] Configurar `React.lazy` + `Suspense` por rota em `router.tsx`, `manualChunks` e script `scripts/check-file-size.mjs`.

### 8.2 Progresso por Assunto, Revisão Espaçada e Caderno de Erros ([`specs/07-progresso-revisao-erros-sdd.md`](07-progresso-revisao-erros-sdd.md))
- [ ] **#7 Assunto e config na sessão:** migration `202701010001_session_assunto.sql`, atualizar `saveSession()` e regenerar `src/types/database.ts`.
- [ ] **#1 Progresso por assunto:** migration `202701010002_assunto_progresso.sql`, lógica pura `assuntoProgress.ts` (intervalos 1/7/30/90 dias) e UI em `StudyWorkspace`, `MateriaDetailPage`, `EstudoPage` e `ConcursoEstudoPage`.
- [ ] **#2 Revisão espaçada (Leitner):** migration `202701010003_item_review.sql`, RPC `record_item_reviews`, espelho `leitner.ts`, rota `/revisoes` e badge no menu.
- [ ] **#3 Caderno de erros:** view `v_caderno_erros` (`security_invoker = true`), rota `/caderno-de-erros` com filtros, arquivamento e ação "Praticar meus erros".

### 8.3 Cronograma, Dashboard "Hoje" e Estatísticas ([`specs/08-planejamento-dashboard-estatisticas-sdd.md`](08-planejamento-dashboard-estatisticas-sdd.md))
- [ ] **#4 Cronograma até a prova:** migration `202701010004_plano_estudo.sql`, algoritmo `gerarPlano.ts` (round-robin, reserva de revisão, alerta de capacidade) e aba "Cronograma" em `ConcursoEstudoPage`.
- [ ] **#5 Dashboard "Hoje":** RPC `get_dashboard_today()`, contagem regressiva formatada, plano de hoje, revisões devidas, "Continuar de onde parei", streak/meta semanal e KPIs compactos com skeletons próprios.
- [ ] **#6 Histórico e estatísticas:** RPC `get_study_stats(p_from, p_to)`, rota `/historico`, gráficos (`BarChart`, `LineChart`, `Heatmap` 12 semanas), cálculo de streak e `profiles.meta_minutos_semana`.

### 8.4 UX das Atividades ([`specs/09-atividades-ux-sdd.md`](09-atividades-ux-sdd.md))
- [ ] **#10 Configuração avançada:** níveis múltiplos, assuntos, quantidade, ordem aleatória (Fisher–Yates em `src/lib/shuffle.ts`), priorização, query string e pontuação com nível misto.
- [ ] **#11 Atalhos de teclado:** `useActivityHotkeys` em Quiz, Simulado, Flashcards, Flipcards e Quiz Escrito, com dicas `<kbd>` e ajuda `?`.
- [ ] **#12 Encerrar e aviso ao sair:** botão "Encerrar" (`abandonado`), `useBlocker` e `beforeunload`; Simulado mantém regra `saida_janela` (spec 03) com botão "Encerrar" e salvamento resiliente.
- [ ] **#14 Tela de encerramento:** resumo comparativo, acordeão de revisão com Markdown e filtro "Só erros", "Refazer só os erros" e "Voltar ao assunto".
- [ ] **#15 Modo Foco:** `FocusModeContext` no `AppShell`, ativação automática em Quiz/Quiz Escrito/Simulado e preferência `profiles.focus_mode_auto`.
- [ ] **#16 Salvamento resiliente:** retry com backoff (3x), fila offline em `localStorage`, `PendingSessionsSync` e idempotência por `crypto.randomUUID()`.

### 8.5 UX Geral ([`specs/10-ux-geral-sdd.md`](10-ux-geral-sdd.md))
- [ ] **#17 404 e tratamento de erro:** `NotFoundPage` (`path: "*"`), `RouteErrorPage`, `ErrorBoundary` interno no `AppShell` e `onError` global no `QueryClient`.
- [ ] **#19 Mobile:** menu mobile como drawer `Sheet` (Esc, overlay, focus trap, ARIA) e índice de assuntos em `Sheet` no `StudyWorkspace` com barra Anterior/Próximo e `scrollIntoView`.
- [ ] **#20 Confirmações e desfazer:** `ConfirmDialog`/`useConfirm` substituindo os 7 `window.confirm` e `deferredDelete` com toast "Desfazer" (6 s).
- [ ] **#21 Skeletons e estados:** `Skeleton`, `CardSkeleton`, `TableSkeleton`, `ListSkeleton` e `QueryState` aplicados em todas as telas, removendo `animate-pulse` manuais.
- [ ] **#22 Edição não salva:** `useUnsavedChanges` (`useBlocker` + `beforeunload`), diálogo com "Salvar e continuar" e rascunho automático em `localStorage`.
- [ ] **#23 Título por página e favicon:** `usePageTitle` / `RouteTitle`, pasta `public/` com favicons e `meta[name="theme-color"]`.
- [ ] **#24 Filtros de concursos e avatar:** filtros em `/concursos` sincronizados na URL (`filterConcursos`) e upload de avatar recortado no bucket `avatars` do Supabase Storage (com limpeza em `delete-account`).

### 8.6 Verificação v3
- [ ] Validar `npm run typecheck`, testes unitários e de componente com cobertura mínima (80% nos módulos-chave / 60% global).
- [ ] Validar `npm run build` com chunk inicial < 250 KB gzip e `grep "window.confirm" src` vazio.
- [ ] Executar cenários `E2E-01` a `E2E-15` (desktop + mobile) e checagem `@axe-core/playwright` sem violações `serious`/`critical`.
