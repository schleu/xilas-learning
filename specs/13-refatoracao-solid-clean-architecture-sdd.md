# Spec 13 — Refatoração SOLID, Clean Code e Clean Architecture (SDD)

Contrato de refatoração pós-[Spec 12](./12-conteudo-geral-sdd.md). Atualiza e conclui os objetivos estruturais da [Spec 11](./11-refatoracao-testes-e2e-sdd.md) sobre a arquitetura atual de **Catálogo de Conteúdo Geral (Modo Estudante)**, cobrindo frontend (`src/`) e backend (`supabase/functions/` e migrations).

**Objetivo:** eliminar o acoplamento direto da UI ao Supabase, encerrar abstrações órfãs, quebrar *God Components* (zerando a `LEGACY_ALLOWLIST` de 400 linhas), eliminar duplicações críticas e aplicar os princípios SOLID e Clean Architecture de forma incremental e verificável.

---

## 1. Guardrails e Métricas de Qualidade (Definition of Done Global)

1. **Limite de tamanho de arquivo:** `npm run check:filesize` verde com **0 arquivos > 400 linhas** em `src/` e **`LEGACY_ALLOWLIST` vazia** em `scripts/check-file-size.mjs`.
2. **Guardrail de arquitetura (`scripts/check-architecture.mjs` + script `npm run check:arch`):**
   - Nenhum import de `@/lib/supabase` em `src/features/**` ou `src/components/**` (exceções transitórias apenas durante a Fase 2 até `src/data/auth.ts` encapsular `setSession` e `AuthContext`; ao final da Fase 2, somente `src/data/**` e `src/lib/**` acessam `@/lib/supabase`).
   - Zero imports de `src/features/concursos/**` a partir de `src/features/estudo/**` (eliminação do ciclo `estudo` ↔ `concursos`).
   - Nenhum uso de `.sort(() => Math.random() - 0.5)` em `src/`.
3. **Gates obrigatórios ao final de cada fase:**
   - `npm run typecheck`
   - `npm run test`
   - `npm run check:filesize`
   - `npm run check:arch` (a partir da Fase 2)
   - `npm run build`
   - `npm run test:e2e` nos fluxos afetados pela fase

---

## 2. Arquitetura Alvo (Clean Architecture)

### 2.1 Frontend (`src/`)

```text
┌──────────────────────────────────────────────────────────────────┐
│  Apresentação: src/features/**  &  src/components/**             │
│  - Componentes declarativos (≤ 250 linhas por arquivo)           │
│  - Zero imports diretos de @/lib/supabase                        │
│  - Zero ciclos entre features (ex.: estudo ✕ concursos)          │
└───────────────────────────────┬──────────────────────────────────┘
                                │ consome
                                ▼
┌──────────────────────────────────────────────────────────────────┐
│  Aplicação / Casos de Uso: src/hooks/** & src/features/**/shared │
│  - useActivitySession, useUserProfile, useLocalStorageState,     │
│    useMobileDrawerState, useCountdown, useStopwatch,             │
│    useActivityHotkeys, useFocusGuard                             │
│  - Dependências injetáveis (DIP) para testabilidade              │
└───────────────────────────────┬──────────────────────────────────┘
                                │ consome
                                ▼
┌──────────────────────────────────────────────────────────────────┐
│  Infraestrutura de Dados: src/data/**                            │
│  - Repositórios por entidade (concursos, materias, assuntos,     │
│    itens, sessions, profile, ranking, auth, userConcursos,       │
│    userConteudoProgress) + queryKeys.ts centralizado             │
│  - Única camada que conversa com supabase e edgeFunctions        │
└───────────────────────────────┬──────────────────────────────────┘
                                │ usa tipos e regras puras
                                ▼
┌──────────────────────────────────────────────────────────────────┐
│  Domínio Puro: src/types/**  &  src/lib/**                       │
│  - Sem React, sem Supabase, sem acesso a window/localStorage     │
│  - scoring, shuffle, slug, studyContext, activityCatalog,        │
│    markdownParser, text, url, studyReferences, studyFilter       │
└──────────────────────────────────────────────────────────────────┘
```

### 2.2 Backend — Supabase Edge Functions (`supabase/functions/`)

```text
┌──────────────────────────────────────────────────────────────────┐
│  Transporte HTTP: <funcao>/index.ts  +  _shared/http.ts          │
│  - createEdgeHandler (CORS via ALLOWED_ORIGINS, método HTTP,     │
│    parse JSON seguro, envelope de erro padronizado)              │
│  - createSupabaseClients (admin/anon)                            │
└───────────────────────────────┬──────────────────────────────────┘
                                │ injeta portas / clientes
                                ▼
┌──────────────────────────────────────────────────────────────────┐
│  Casos de Uso: <funcao>/useCase.ts (ou useCases.ts)              │
│  - Lógica pura de negócio desacoplada de Deno.serve e Deno.env   │
│  - Testável em isolamento via mocks das portas                   │
└───────────────────────────────┬──────────────────────────────────┘
                                │ usa
                                ▼
┌──────────────────────────────────────────────────────────────────┐
│  Provedores de IA: _shared/ai/**                                 │
│  - types.ts        (contratos AIProvider / AIProviderConfig)     │
│  - http.ts         (fetchJsonWithTimeout compartilhado)          │
│  - presets.ts      (registro declarativo único de provedores)    │
│  - chained.provider.ts (fallback resiliente)                     │
│  - factory.ts      (apenas composição da cadeia)                 │
│  - openai / gemini / anthropic / mock adapters (LSP + OCP)       │
└──────────────────────────────────────────────────────────────────┘
```

---

## 3. Fase 1 (P0) — Estabilização, Integridade de Cache e Bugs Críticos

Foco: corrigir falhas reais de cache, aleatoriedade, timer, validação de URL e restaurar `npm run check:filesize` sem alterar o comportamento funcional esperado.

### 3.1 Correção de colisões de cache no React Query
- Padronizar `src/data/queryKeys.ts` adicionando as chaves faltantes:
  - `concursos.options`: `["concursos", "options"] as const`
  - `materias.count`: `["materias", "count"] as const`
  - `estudo.counts`: `["estudo", "counts"] as const`
  - `assuntos.catalogIndex`: `["assuntos", "catalog-index"] as const`
  - `itens.availability(tipo)`: `["itens", "availability", tipo] as const`
  - `llmProviders`: `["llm-providers-catalog"] as const`
- Corrigir colisões existentes:
  - `SimuladoPage.tsx`: trocar `["concursos"]` (que faz `select("id, titulo")`) por `queryKeys.concursos.options` para não sobrescrever o cache de `Concurso` completo usado por `ConcursosPage.tsx` e `DashboardPage.tsx`.
  - `MateriaEstudoPage.tsx` e `ConcursoEstudoPage.tsx`: alinhar ordenação da query `["materias"]` (`nome asc`, consistente com `EstudoPage`, `MateriaDetailPage` e `ActivitySetupCard`).
  - `MateriaDetailPage.tsx` vs `MateriaEstudoPage.tsx`: padronizar projeção dos dados de `flashcards`, `flipcards` e `questoes` sob as mesmas chaves (ou usar chaves distintas para projeção resumida vs completa).

### 3.2 Invalidação pós-sessão
- Após `saveCompletedSession` concluir com sucesso (no hook `useActivitySession` e, enquanto não migradas, nas páginas de atividade), invalidar:
  - `queryKeys.ranking.personal()`
  - prefixo `["ranking", "global"]`
  - `queryKeys.profile(userId)`

### 3.3 Correção de bugs pontuais
- **`SimuladoPage.tsx`:** substituir `[...rawQuestions].sort(() => Math.random() - 0.5)` por `shuffle()` de `@/lib/shuffle` (Fisher–Yates puro e imutável).
- **`src/features/atividades/shared/useCountdown.ts`:** remover `secondsLeft` do array de dependências do `useEffect` (controlar expiração e tick via ref/estado funcional para que `window.setInterval` seja criado apenas uma vez por execução enquanto `running === true`). Adicionar teste unitário garantindo que `setInterval` não é recriado a cada segundo.
- **`ConcursosPage.tsx`:** validar `c.edital_url` com `isSafeHttpUrl` antes de renderizar `<a href={c.edital_url}>` (mesmo padrão já aplicado em `StudyWorkspace.tsx`).
- **`DashboardPage.tsx` e `ConcursoEstudoPage.tsx`:** usar `formatConcursoDate` de `concursoFormat.ts`, removendo a função `formatDate` duplicada em `ConcursoEstudoPage.tsx` e a exibição crua `YYYY-MM-DD` em `DashboardPage.tsx`.
- **`PerfilPage.tsx`:** remover IIFE redundante na exibição do nickname e reutilizar `currentNickname` já calculado no componente.

### 3.4 Restauração do `check:filesize` — Decomposição de `conteudoMatcher.ts`
`src/features/concursos/conteudoMatcher.ts` (~460 linhas) falha atualmente em `npm run check:filesize` e mistura três responsabilidades distintas. Quebrar em:
```text
src/features/concursos/
  conteudoParser.ts     # parseConteudoDescricao, splitTopLevelSegments,
                        # ParsedConteudoTopic, ParsedConteudoDescricao
  catalogResolver.ts    # resolveConcursoStudyCatalog, pickBestMateriaForConteudo,
                        # pickBestAssuntosForConteudo, ConcursoStudyResolution
  topicMatcher.ts       # matchTopicToAssuntos, extractCitedRanges,
                        # codeMatchesCitedRanges, textMatchesAssunto
  conteudoMatcher.ts    # barrel fino de re-export (≤ 30 linhas)
```
O barrel preserva compatibilidade de imports existentes e mantém `tests/conteudoMatcher.test.ts` verde sem alterações.

### Critérios de aceitação da Fase 1
- `npm run check:filesize` passa (apenas as 4 exceções legadas remanescentes na `LEGACY_ALLOWLIST`).
- Nenhuma colisão de `queryKey` com shapes/ordenações distintas.
- Testes de `useCountdown`, `conteudoMatcher` e `shuffle` verdes.
- `DashboardPage` exibe datas no formato `dd/mm/aaaa`; links de edital inseguros não são renderizados como `<a>`.

---

## 4. Fase 2 (P1) — Camada de Dados, Quebra de Ciclos e Reuso (DIP / DRY / OCP)

Foco: encerrar o acesso direto ao Supabase na camada de apresentação, tornar o grafo de dependências entre features acíclico e eliminar duplicações transversais.

### 4.1 Completar e adotar `src/data/`
- **Criar:**
  - `src/data/concursos.ts`: `listConcursos`, `listConcursoOptions`, `getConcursoById`, `listConteudosByConcurso`.
  - `src/data/profile.ts`: `getProfileById`, `updateProfile`, `updateLlmPreferences`.
  - `src/data/ranking.ts`: `getGlobalRanking`, `getPersonalPerformance` (centralizando o tipo `PersonalPerformance`).
  - `src/data/auth.ts`: encapsular `setAuthSession` e `authenticateWithNickname` para desacoplar `LoginPage.tsx` de `supabase.auth`.
- **Estender e adotar em todas as páginas:**
  - `src/data/materias.ts`: `listMaterias` (ordenação única por `nome asc`), `countMaterias`, `getMateriaById`.
  - `src/data/assuntos.ts`: `listAssuntosByMateria`, `listAssuntosCatalogIndex`, `listAssuntosByIds`, `countAssuntosByMateria`.
  - `src/data/itens.ts`: `listFlashcards`, `listFlipcards`, `listQuestoes`, `listActivityAvailability(tipo)` via mapa de estratégia (OCP, eliminando a cadeia `if/else` em `ActivitySetupCard.tsx`), `countAtividadesByMateria`.
  - `src/data/sessions.ts`: manter re-export/implementação de `saveCompletedSession` e `listUserSessions`.
- **Ativar guardrail:** criar `scripts/check-architecture.mjs` e adicionar `"check:arch": "node scripts/check-architecture.mjs"` ao `package.json`.

### 4.2 Quebra do ciclo `features/estudo` ↔ `features/concursos`
Mover utilitários transversais de `src/features/concursos/studyHelpers.ts` para `src/lib/`:
- `src/lib/text.ts`: `normalizeSearchText` (reutilizar também em `SimuladoPage.tsx`, removendo normalização inline).
- `src/lib/url.ts`: `isSafeHttpUrl`.
- `src/lib/studyReferences.ts`: `STUDY_REFERENCE_LABELS`, `normalizeStudyReferences`.
- `src/lib/studyFilter.ts`: `StudyMateriaGroup`, `filterStudyContent`.

`features/estudo` não deve importar nada de `features/concursos`. Manter `studyHelpers.ts` apenas com o que for exclusivo de concursos (ou removê-lo se ficar vazio após a migração).

### 4.3 Catálogo único de Atividades e Níveis (OCP / DRY)
Criar `src/lib/activityCatalog.ts` como fonte única de verdade:
- `ALL_ATIVIDADE_NIVEIS: readonly AtividadeNivel[]`
- `ACTIVITY_CATALOG` contendo `{ tipo, slug, label, shortLabel, description, badge, supportsAssuntoFilter }`
- `parseNivelParam(raw: string | null): AtividadeNivel`

Eliminar definições duplicadas em `StudyWorkspace.tsx`, `MateriaDetailPage.tsx`, `AtividadesHubPage.tsx`, `PerfilPage.tsx`, `ActivitySetupCard.tsx`, `SimuladoPage.tsx`, `FlashcardsPage.tsx`, `FlipcardsPage.tsx`, `QuizPage.tsx` e `QuizEscritoPage.tsx`.

### 4.4 Hooks compartilhados (`src/hooks/`)
- `src/hooks/useUserProfile.ts`: exporta `useUserProfile()` e `useEnabledActivities()`, substituindo as 6 queries duplicadas de perfil (`MateriaDetailPage`, `MateriaEstudoPage`, `ConcursoEstudoPage`, `AtividadesHubPage`, `ConfiguracoesPage`, `PerfilPage`).
- `src/hooks/useLocalStorageState.ts`: encapsula leitura/escrita segura com `try/catch` e serialização tipada, substituindo as 3 implementações manuais em `AppShell.tsx`, `StudyWorkspace.tsx` e `FlipcardsPage.tsx` (além de persistir o tema claro/escuro em `AppShell.tsx`).
- `src/hooks/useMobileDrawerState.ts`: encapsula `document.body.style.overflow = "hidden"`, tecla `Escape` e listener `matchMedia` de breakpoint desktop, substituindo o `useEffect` duplicado entre `AppShell.tsx` e `StudyWorkspace.tsx`.

### 4.5 Reuso de componentes e performance
- Extrair `src/features/estudo/assuntoActivities.ts` (`buildItemCountsMap`, `buildAssuntoActivityRows`) e `src/features/estudo/components/AssuntoActivitiesTable.tsx`, eliminando a duplicação entre `StudyWorkspace.tsx` e `MateriaDetailPage.tsx`.
- Separar `src/lib/markdownParser.ts` (parser puro `parseMarkdownBlocks` + tipos `MarkdownBlock`) de `src/components/ui/study-markdown.tsx` e memoizar `parseMarkdownBlocks(content)` com `useMemo` em `StudyMarkdown`.

### Critérios de aceitação da Fase 2
- `npm run check:arch` verde: **0 imports** de `@/lib/supabase` em `src/features/**` e `src/components/**` (exceto `AuthContext.tsx`, se mantido como boundary de sessão), **0 imports** de `features/concursos` em `features/estudo`, **0 ocorrências** de `Math.random() - 0.5`.
- Todas as queries usam `queryKeys` de `src/data/queryKeys.ts`.
- Cobertura de testes ≥ 80% em `src/lib/` e `src/data/`.

---

## 5. Fase 3 (P2) — Decomposição SRP dos God Components e Engine Unificada de Atividades

Foco: adotar integralmente `useActivitySession` nas 5 atividades, decompor os 4 arquivos da `LEGACY_ALLOWLIST` + `PerfilPage` + `AppShell`, e zerar a `LEGACY_ALLOWLIST`.

### 5.1 Evolução de `useActivitySession` e contratos (LSP / ISP)
- Em `src/features/atividades/shared/activitySessionTypes.ts`:
  - Estender `SessionConfig` com:
    - `materiaIds?: string[]` (para `Simulado`, mantendo `materiaId` como matéria principal de persistência sem violar LSP)
    - `onSaved?: (sessionId: string) => void` (callback de invalidação injetado — DIP)
    - `autoAdvance?: boolean`
- Em `src/features/atividades/shared/ActivitySummaryScreen.tsx`:
  - Aceitar `ActivitySessionSummary` + ações opcionais (`onRetry`, `onRetryErrors`, `onRetrySave` quando `saveError` existir), preservando suporte ao layout atual de revisão de itens.

### 5.2 Migração das 5 atividades para adapters + `useActivitySession`
Cada página de atividade fica com responsabilidade apenas de configuração visual e renderização do item atual (≤ 200 linhas):

| Diretório | Novos módulos | Hooks compartilhados adotados |
| :--- | :--- | :--- |
| `src/features/atividades/flashcards/` | `flashcardAdapter.ts`, `FlashcardsPage.tsx` (≤ 180) | `useActivitySession`, `useActivityHotkeys` |
| `src/features/atividades/flipcards/` | `flipcardAdapter.ts`, `FlipcardConfigTab.tsx`, `FlipcardsPage.tsx` (≤ 200) | `useActivitySession`, `useCountdown`, `useLocalStorageState` |
| `src/features/atividades/quiz/` | `quizAdapter.ts`, `QuizPage.tsx` (≤ 200) | `useActivitySession`, `useStopwatch`, `useActivityHotkeys` |
| `src/features/atividades/quiz-escrito/` | `quizEscritoAdapter.ts`, `QuizEscritoPage.tsx` (≤ 200) | `useActivitySession` |
| `src/features/atividades/simulado/` | `simuladoAdapter.ts`, `useFocusGuard.ts`, `SimuladoSetupForm.tsx`, `SimuladoRunner.tsx`, `SimuladoPage.tsx` (≤ 200) | `useActivitySession`, `useCountdown`, `useFocusGuard` |

- `useFocusGuard(enabled, onLeave)` encapsula `visibilitychange` e `window.blur` da regra anti-saída do Simulado (Spec 03).
- `SimuladoSetupForm` reaproveita `src/data/concursos.ts` e `src/data/itens.ts` (com lógica compartilhada de contagem/auto-seleção de nível junto com `ActivitySetupCard.tsx`).

### 5.3 Decomposição de `StudyWorkspace.tsx` (~955 linhas) e `MateriaDetailPage.tsx` (~508 linhas)
```text
src/features/estudo/workspace/
  StudyWorkspace.tsx          # orquestrador (≤ 220 linhas, interface segregada)
  StudyWorkspaceHeader.tsx    # título, voltar, badges, progresso de conteúdo
  StudyAssuntoViewer.tsx      # card + abas Resumo / Conteúdo / Referências / Atividades
  StudyReferencesTab.tsx      # lista segura de referências externas
  StudyContentSidebar.tsx     # gatilho mobile + faixa desktop colapsada + busca/lista
```
- `src/features/estudo/MateriaDetailPage.tsx` (≤ 220 linhas) + `src/features/estudo/useMateriaDetailData.ts` + reuso de `AssuntoActivitiesTable.tsx`.
- Atualizar `StudyWorkspaceProps` (ISP) agrupando metadados e reduzindo props soltas (ex.: `header`, `selection`, `navigation`).

### 5.4 Decomposição de `PerfilPage.tsx` (~392 linhas) e `AppShell.tsx` (~374 linhas)
- `src/features/auth/ActivityPreferencesCard.tsx`: toggles de atividades habilitadas.
- `src/features/auth/DeleteAccountDialog.tsx`: modal de exclusão permanente com confirmação por nickname e senha.
- `src/components/layout/DesktopSidebar.tsx`: sidebar desktop colapsável com tooltips.
- `src/components/layout/MobileNavDrawer.tsx`: header mobile + drawer usando `useMobileDrawerState`.

### 5.5 Zerar `LEGACY_ALLOWLIST`
- Esvaziar `LEGACY_ALLOWLIST` em `scripts/check-file-size.mjs` (todos os 4 arquivos removidos: `SimuladoPage.tsx`, `FlipcardsPage.tsx`, `StudyWorkspace.tsx`, `MateriaDetailPage.tsx`).

### Critérios de aceitação da Fase 3
- `LEGACY_ALLOWLIST.size === 0` e `npm run check:filesize` verde.
- Todas as 5 atividades utilizam `useActivitySession` e invalidam cache pós-sessão.
- Nenhum código de UI duplicado para a tabela de atividades de assunto.
- Testes de componente (`StudyWorkspace`, `AppShell`, `useActivitySession`, `useActivityHotkeys`, `useCountdown`) e E2E dos fluxos de estudo e atividades verdes.

---

## 6. Fase 4 (P3) — Backend (Edge Functions, IA, Transação SQL) e Higiene

Foco: aplicar SOLID/DRY nas Edge Functions, garantir atomicidade na gravação de sessões, alinhar contrato de IA e remover dependências sem uso.

### 6.1 Refatoração de `supabase/functions/_shared/ai/`
- **`http.ts`:** extrair `fetchJsonWithTimeout(url, init, timeoutMs, providerLabel)`, eliminando as 6 duplicações de `AbortController` / `setTimeout` / `clearTimeout` / leitura de erro HTTP entre `openai.adapter.ts`, `gemini.adapter.ts` e `anthropic.adapter.ts`.
- **Respeito a `baseUrl` (LSP):**
  - `GeminiAdapter` passa a usar `config.baseUrl ?? "https://generativelanguage.googleapis.com/v1beta"`.
  - `AnthropicAdapter` passa a usar `config.baseUrl ?? "https://api.anthropic.com/v1"`.
- **Configuração explícita no `OpenAIAdapter` (OCP):**
  - Adicionar `extraHeaders?: Record<string, string>` e `supportsJsonObjectFormat?: boolean` em `AIProviderConfig`.
  - Remover as verificações hardcoded `this.baseUrl.toLowerCase().includes("openrouter.ai")` de dentro de `OpenAIAdapter`.
- **Separação de responsabilidades em `factory.ts` (SRP + OCP):**
  - `chained.provider.ts`: classe `ChainedAIProvider`.
  - `presets.ts`: mapa/array declarativo único de definições de preset (id, label, description, env keys, modelo padrão, flags de adapter), alimentando tanto `listAvailableLlmProviders()` quanto `createAIProviderForTask()`.
  - `factory.ts`: apenas composição da cadeia de fallback.
- **`MockAIAdapter` (LSP + limpeza pós-Spec 12):**
  - Remover os 7 schemas legados das Edge Functions excluídas na Spec 12 (`generate_flashcards`, `generate_flipcards`, `generate_quiz`, `generate_quiz_escrito`, `generate_study_content`, `extract_concurso_data`, `extract_and_classify_pdf_questions`).
  - Manter `evaluate_written_answer` e lançar erro explícito para `schemaName` desconhecido em vez de retornar `{}`.
- **`LLMTaskKey`:** reduzir o union type em `src/types/database.ts` e `supabase/functions/_shared/auth.ts` para `"evaluate_written"`, mantendo leitura tolerante de chaves legadas já gravadas em `profiles.llm_preferences`.

### 6.2 Edge Functions desacopladas e testáveis
- Criar `supabase/functions/_shared/http.ts`:
  - `createEdgeHandler({ methods, requireAuth?, handler })`: trata `OPTIONS`, valida método HTTP, CORS configurável via `Deno.env.get("ALLOWED_ORIGINS")` (fallback controlado quando não definido), parse seguro de JSON e envelope `{ ok: false, error: { code, message } }`.
  - `createSupabaseClients()`: centraliza validação de env e criação de `adminClient` / `anonClient`.
- Extrair casos de uso com dependências injetáveis:
  - `supabase/functions/nickname-auth/useCases.ts` (`registerWithNickname`, `loginWithNickname`, `loginLegacyEmail`).
  - `supabase/functions/delete-account/useCase.ts` (`deleteUserAccount`).
  - `supabase/functions/evaluate-written-answer/useCase.ts` (`evaluateWrittenAnswerUseCase`).
- **Paridade de regras compartilhadas (Front ↔ Back):**
  - Adicionar teste unitário de paridade em `tests/` cobrindo `formatStudyContextPreview` (`src/lib/studyContext.ts`) vs `formatStudyContextForPrompt` (`supabase/functions/_shared/studyContext.ts`) e `normalizeNickname` / `NICKNAME_REGEX` / `SYNTHETIC_EMAIL_DOMAIN` entre `src/features/auth/nickname.ts` e `supabase/functions/nickname-auth`.

### 6.3 Atomicidade na persistência de sessão (Migration SQL)
- Criar nova migration `supabase/migrations/<timestamp>_save_completed_session_rpc.sql` definindo:
  - `public.save_completed_session(p_session jsonb, p_answers jsonb) returns uuid`
  - `SECURITY INVOKER`, obtendo `user_id` via `auth.uid()` (impede spoofing de usuário).
  - Insere em `public.activity_sessions` e em `public.activity_answers` na **mesma transação**, evitando sessões órfãs sem respostas em caso de falha no segundo `insert`.
- Atualizar `src/data/sessions.ts` para chamar `supabase.rpc("save_completed_session", ...)`.

### 6.4 Higiene de dependências (`package.json`)
Remover dependências sem uso confirmado em `src/`:
- `react-hook-form`
- `@hookform/resolvers`
- `zod` (usado apenas nas Edge Functions via `esm.sh`)
- `@radix-ui/react-select`
- `@radix-ui/react-separator`

Validar com `npm run typecheck && npm run test && npm run build`.

### Critérios de aceitação da Fase 4
- Nenhuma duplicação de `AbortController`/timeout nos adaptadores de IA.
- `GeminiAdapter` e `AnthropicAdapter` respeitam `config.baseUrl`.
- `MockAIAdapter` falha explicitamente em schemas desconhecidos.
- `saveCompletedSession` persiste sessão e respostas atomicamente via RPC.
- `package.json` sem dependências órfãs; build e testes verdes.

---

## 7. Matriz de Rastreabilidade e Ordem de Execução (PRs Incrementais)

| Achado | Princípio | Fase | Arquivos Principais | Verificação |
| :--- | :--- | :--- | :--- | :--- |
| Colisão de `queryKey` | Clean Arch / Integridade | Fase 1 | `queryKeys.ts`, `SimuladoPage`, `MateriaDetailPage`, `MateriaEstudoPage`, `ConcursoEstudoPage` | Testes + inspeção de chaves |
| Invalidação pós-sessão ausente | Integridade de Cache | Fase 1 / 3 | `useActivitySession.ts`, páginas de atividade | Teste de invalidação |
| `Math.random() - 0.5` | Clean Code / Corretude | Fase 1 | `SimuladoPage.tsx` | `check:arch` + testes |
| `useCountdown` recria `setInterval` | Bug / Performance | Fase 1 | `useCountdown.ts` | Teste unitário com fake timers |
| `edital_url` sem `isSafeHttpUrl` | Segurança / Consistência | Fase 1 | `ConcursosPage.tsx` | Teste unitário / componente |
| `conteudoMatcher.ts` > 400 linhas | SRP | Fase 1 | `conteudoParser.ts`, `catalogResolver.ts`, `topicMatcher.ts` | `check:filesize` + `conteudoMatcher.test.ts` |
| UI acoplada ao Supabase (19 arquivos) | Clean Arch / DIP | Fase 2 | `src/data/*`, `scripts/check-architecture.mjs` | `check:arch` |
| Ciclo `estudo` ↔ `concursos` | Clean Arch (ADP) | Fase 2 | `src/lib/{text,url,studyReferences,studyFilter}.ts` | `check:arch` |
| Catálogo de atividades fragmentado | OCP / DRY | Fase 2 | `src/lib/activityCatalog.ts` | `typecheck` + testes |
| Perfil/drawer/localStorage duplicados | DRY | Fase 2 | `src/hooks/*` | Testes de hook |
| `StudyMarkdown` sem `useMemo` | SRP / Performance | Fase 2 | `src/lib/markdownParser.ts`, `study-markdown.tsx` | Testes + `typecheck` |
| 5 atividades fora do `useActivitySession` | DRY / LSP / DIP | Fase 3 | `flashcards/`, `flipcards/`, `quiz/`, `quiz-escrito/`, `simulado/` | Testes + E2E |
| `LEGACY_ALLOWLIST` com 4 arquivos | SRP / ISP | Fase 3 | `StudyWorkspace`, `MateriaDetailPage`, `SimuladoPage`, `FlipcardsPage` | `check:filesize` (0 exceções) |
| Duplicação HTTP e switches em `_shared/ai/` | SRP / OCP / LSP | Fase 4 | `_shared/ai/{http,presets,chained.provider,factory}.ts` | Testes + Edge Functions |
| Edge Functions acopladas a `Deno.serve` | DIP / Testabilidade | Fase 4 | `_shared/http.ts`, `*/useCase(s).ts` | Testes unitários + paridade |
| Dois `insert`s não-atômicos | Confiabilidade | Fase 4 | Migration RPC + `src/data/sessions.ts` | `db:reset` + teste de sessão |
| Dependências não utilizadas | Clean Code / Higiene | Fase 4 | `package.json` | `typecheck` + `test` + `build` |

### Sequência recomendada de PRs
1. **PR 1 (Fase 1 / P0):** Estabilização, cache, bugs pontuais e quebra de `conteudoMatcher.ts` (`check:filesize` verde).
2. **PR 2 (Fase 2 / P1):** Camada `src/data/`, quebra do ciclo `estudo` ↔ `concursos`, `src/lib/activityCatalog.ts`, `src/hooks/` e guardrail `check:arch`.
3. **PR 3 (Fase 3 / P2):** Evolução e adoção de `useActivitySession` nas 5 atividades, decomposição dos God Components e `LEGACY_ALLOWLIST` zerada.
4. **PR 4 (Fase 4 / P3):** Refatoração `_shared/ai/`, wrapper/casos de uso das Edge Functions, RPC `save_completed_session`, testes de paridade e limpeza do `package.json`.

> **Nota de execução:** Cada PR deve ser aberto e validado individualmente com `npm run typecheck && npm run test && npm run check:filesize && npm run build` (e `npm run check:arch` a partir do PR 2), mantendo reversibilidade total em caso de regressão.
