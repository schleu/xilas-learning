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
- [x] Instalar `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`, cobertura v8 no Vitest, `@playwright/test` (`chromium-desktop` + `mobile`) e `@axe-core/playwright`.
- [x] Criar `supabase/seed.sql` para testes E2E e adaptador mock de IA (`_shared/ai/mock.adapter.ts`) quando `LLM_PRIMARY_BASE_URL=mock`.
- [x] Criar camada `src/data/` completa (`auth`, `concursos`, `materias`, `assuntos`, `itens`, `sessions`, `profile`, `ranking`, `progresso`, `revisoes`, `plano`, `dashboard`, `userConcursos`, `userConteudoProgress`) e `queryKeys.ts` centralizado.
- [x] Criar `useActivitySession`, `ActivityLayout`, `useCountdown`, `useStopwatch`, `useActivityHotkeys` e `shuffle.ts`, migrando as 5 atividades para adapters.
- [x] Quebrar arquivos gigantes (`StudyWorkspace`, `MateriaDetailPage`, `SimuladoPage`, `FlipcardsPage`, `PerfilPage`, `AppShell`, `ActivitySetupCard`, `ActivitySummaryScreen`, `DashboardPage`, `RevisoesPage`, `conteudoMatcher`) e zerar `LEGACY_ALLOWLIST` (todos ≤ 400 linhas). *(Nota: `ConcursoFormPage` removido pela Spec 12.)*
- [x] Configurar `React.lazy` + `Suspense` por rota em `router.tsx` (com `PageSkeleton`), `manualChunks`, `scripts/check-file-size.mjs`, `scripts/check-architecture.mjs` e `.github/workflows/ci.yml`.

### 8.2 Progresso por Assunto, Revisão Espaçada e Caderno de Erros ([`specs/07-progresso-revisao-erros-sdd.md`](07-progresso-revisao-erros-sdd.md))
- [x] **#7 Assunto e config na sessão:** migration `20270102020001_session_assunto_and_atomic_save.sql`, RPC atômica/idempotente `save_completed_session` e tipos atualizados em `src/types/database.ts` / `src/types/studyProgress.ts`.
- [x] **#1 Progresso por assunto:** migration `20270102020002_assunto_progresso.sql` (migrando `user_assunto_progress`), lógica pura `assuntoProgress.ts` (intervalos 1/7/30/90 dias), transição automática após 60 s e UI em `StudyWorkspace`, `MateriaDetailPage`, `EstudoPage` e `ConcursoEstudoPage`.
- [x] **#2 Revisão espaçada (Leitner):** migration `20270102020003_item_review_and_caderno_erros.sql`, RPC `record_item_reviews`, espelho `leitner.ts`, rota `/revisoes` e badge no menu lateral.
- [x] **#3 Caderno de erros:** view `v_caderno_erros` (`security_invoker = true`), rota `/caderno-de-erros` com filtros, arquivamento e ação "Praticar meus erros".

### 8.3 Cronograma, Dashboard "Hoje" e Estatísticas ([`specs/08-planejamento-dashboard-estatisticas-sdd.md`](08-planejamento-dashboard-estatisticas-sdd.md))
- [x] **#4 Cronograma até a prova:** migration `20270102020004_plano_estudo_and_dashboard_rpc.sql`, algoritmo `gerarPlano.ts` (round-robin, reserva de revisão, simulado a cada 3 dias, alerta de capacidade) e aba "Cronograma" em `ConcursoEstudoPage`.
- [x] **#5 Dashboard "Hoje":** RPC `get_dashboard_today()`, contagem regressiva formatada, plano de hoje, revisões devidas, "Continuar de onde parei", streak/meta semanal e KPIs compactos com skeletons próprios.
- [ ] **#6 Histórico de estudo:** *mantido intencionalmente em [`BACKLOG.md`](../BACKLOG.md) — não implementado nesta entrega.* *(Streak e `profiles.meta_minutos_semana` foram entregues junto ao Dashboard "Hoje".)*

### 8.4 UX das Atividades ([`specs/09-atividades-ux-sdd.md`](09-atividades-ux-sdd.md))
- [x] **#10 Configuração avançada:** níveis múltiplos, assuntos, quantidade, ordem aleatória (Fisher–Yates em `src/lib/shuffle.ts`), embaralhar alternativas (Quiz), priorização, query string e pontuação com nível misto.
- [x] **#11 Atalhos de teclado:** `useActivityHotkeys` em Quiz, Simulado, Flashcards, Flipcards e Quiz Escrito, com dicas `<kbd>` e modal `?` no `ActivityLayout`.
- [x] **#12 Encerrar e aviso ao sair:** botão "Encerrar" (`abandonado`), `ActivityLeaveGuard` (`useBlocker` seguro + `beforeunload`); Simulado mantém regra `saida_janela` (`useFocusGuard`).
- [x] **#14 Tela de encerramento:** resumo comparativo, acordeão de revisão com Markdown e filtro "Só erros", "Refazer só os erros", "Voltar ao assunto" e mensagem Leitner.
- [x] **#15 Modo Foco:** `FocusModeContext` no `AppShell`, ativação automática em Quiz/Quiz Escrito/Simulado e preferência `profiles.focus_mode_auto`.
- [x] **#16 Salvamento resiliente:** retry com backoff (3x), fila offline em `localStorage`, `PendingSessionsSync` e idempotência por `crypto.randomUUID()` na RPC `save_completed_session`.

### 8.5 UX Geral ([`specs/10-ux-geral-sdd.md`](10-ux-geral-sdd.md))
- [x] **#17 404 e tratamento de erro:** `NotFoundPage` (`path: "*"`), `RouteErrorPage`, `ErrorBoundary` interno no `AppShell` e `onError` global no `QueryClient`.
- [x] **#19 Mobile:** menu mobile e lista do conteúdo em tela inteira com `useMobileDrawerState`, `scrollIntoView` ao escolher assunto e barra fixa Anterior/Próximo no `StudyWorkspace`.
- [x] **#20 Confirmações:** `ConfirmDialog`/`ConfirmProvider`/`useConfirm` (0 `window.confirm` no projeto). *(`deferredDelete` de itens do catálogo superado pela Spec 12.)*
- [x] **#21 Skeletons e estados:** `Skeleton`, `CardSkeleton`, `TableSkeleton`, `ListSkeleton`, `PageSkeleton` e `QueryState` aplicados nas telas, removendo `animate-pulse` manuais.
- [x] **#22 Edição não salva:** *superado pela Spec 12 (catálogo somente leitura para estudantes).*
- [x] **#23 Título por página e favicon:** `usePageTitle` / `RouteTitle`, pasta `public/` (`favicon.svg`, `favicon.ico`, `apple-touch-icon.png`) e `meta[name="theme-color"]`.
- [x] **#24 Avatar no Perfil:** upload com recorte quadrado (256×256 WebP) no bucket `avatars` (migration `20270102020005_avatars_storage_bucket.sql`), componente `Avatar` no `AppShell`/`RankingPage`/`PerfilPage` e limpeza em `delete-account`. *(Filtros em `/concursos` permanecem em [`BACKLOG.md`](../BACKLOG.md).)*

### 8.6 Verificação v3 + Spec 13 (SOLID / Clean Architecture)
- [x] **Spec 13 Fases 1–4 concluídas:** `check:filesize` (0 exceções legadas), `check:arch` (0 imports diretos de Supabase em UI/features, 0 ciclos `estudo ↔ concursos`), camada `_shared/ai/{http,presets,chained.provider,factory}.ts`, `_shared/http.ts` + `useCase(s).ts` nas 4 Edge Functions, RPC atômica `save_completed_session`, testes de paridade e limpeza de dependências sem uso no `package.json`.
- [x] Validados `npm run typecheck`, `npm test`, `npm run check:filesize`, `npm run check:arch`, `npm run build` e deploy das 5 migrations + 4 Edge Functions no Supabase remoto (`opziientcogefbivmdob`).
