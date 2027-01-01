# 11 — Refatoração, Código Compartilhado e Testes E2E (SDD)

Contrato da **Fase 8E**. Trata arquivos gigantes, lógica duplicada entre atividades e a ausência de testes de componente e E2E. **Deve ser iniciada antes** das specs 07–10 nas áreas que elas tocam (ver §6).

---

## 1. Quebra de arquivos gigantes

**Meta:** nenhum arquivo de `src/` com mais de **400 linhas**, nem componente com mais de **8 `useState`**. Verificação por script `scripts/check-file-size.mjs` no CI (lista de exceções temporárias com prazo).

### 1.1 `MateriaDetailPage.tsx` (~2078 linhas)
```
src/features/estudo/materia/
  MateriaDetailPage.tsx        # layout + tabs (≤ 200)
  useMateriaData.ts            # queries (matéria, assuntos, itens, contagens)
  useMateriaMutations.ts       # 8 mutations, com invalidação centralizada
  assuntos/AssuntosSection.tsx, AssuntoFormDialog.tsx, ImportAssuntosDialog.tsx
  itens/FlashcardsTable.tsx, FlipcardsTable.tsx, QuestoesTable.tsx
  itens/ItemFormDialog.tsx     # formulário genérico por tipo (zod schema por tipo)
  itens/GenerateWithAiDialog.tsx
```

### 1.2 `StudyWorkspace.tsx` (~1852 linhas)
```
src/features/estudo/workspace/
  StudyWorkspace.tsx           # orquestra (≤ 250)
  useWorkspaceState.ts         # assunto selecionado, edição, drafts (useReducer)
  AssuntoIndex.tsx             # lista + status (spec 07) + Sheet mobile (spec 10)
  ContentTabs.tsx              # Resumo / Conteúdo / Referências / Atividades
  ContentEditor.tsx            # edição + rascunho + useUnsavedChanges
  GenerateContentButton.tsx
  AssuntoProgressActions.tsx
```

### 1.3 `ConcursoFormPage.tsx` (~1007) e `SimuladoPage.tsx` (~710)
- ConcursoForm: `ImportConcursoPanel` (link/PDF/texto), `ConcursoFields`, `ConteudoProgramaticoEditor`, `useConcursoForm` (react-hook-form + zod, no lugar dos ~25 `useState`).
- Simulado: passa a usar `useActivitySession` (§2) + `useCountdown` + `useAntiLeave` (regras de saída da spec 03); a UI fica em `SimuladoQuestion.tsx` e `SimuladoNavigator.tsx`.

### 1.4 Camada de dados
- `src/data/` com funções de acesso por entidade (`materias.ts`, `assuntos.ts`, `itens.ts`, `sessions.ts`, `progresso.ts`) e `queryKeys.ts` centralizado, no lugar das strings de query key soltas.
- Páginas não chamam `supabase.from()` diretamente (regra verificada por grep no CI).

---

## 2. Código compartilhado das atividades

### 2.1 `useActivitySession<TItem, TAnswer>`
`src/features/atividades/shared/useActivitySession.ts`, uma máquina de estados:
```
setup ──start(config)──▶ loading ──▶ running ──finish/abandon/timeout/leave──▶ saving ──▶ summary
                                          ▲                                         │
                                          └──────────── restart / retryErrors ◀─────┘
```
Responsabilidades:
- carregar os itens (`loadItems(config)`) com filtros, quantidade e embaralhamento (spec 09 §1);
- índice atual, respostas, `answer(item, resposta)` → calcula `acertou`, pontos (`scoring.ts`) e tempo gasto;
- integração com Modo Foco, `useBlocker`/`beforeunload` e atalhos;
- salvamento resiliente (spec 09 §6) + `record_item_reviews`;
- saída: `{ state, current, progress, answers, summary, actions }`.

Cada atividade só fornece um **adapter**:
```ts
interface ActivityAdapter<TItem, TAnswer> {
  tipo: AtividadeTipo;
  itemTipo: 'flashcard' | 'flipcard' | 'questao';
  loadItems(config: SessionConfig): Promise<TItem[]>;
  evaluate(item: TItem, answer: TAnswer): Promise<{ acertou: boolean; score?: number; feedback?: string }>;
  toReviewEntry(item: TItem, answer: TAnswer): ReviewEntry; // para o acordeão
}
```

### 2.2 Outros compartilhados
- `ActivityLayout` (cabeçalho com progresso, timer, Encerrar, atalhos `?`).
- `useCountdown`, `useStopwatch`, `useActivityHotkeys`, `shuffle`.
- `ActivitySummaryScreen` consome só `summary` + `ReviewEntry[]`.

**Meta:** o código específico de cada página de atividade fica abaixo de 200 linhas; a lógica de acertos e pontos existe num único lugar.

---

## 3. Testes de unidade e de componente

- Adicionar `@testing-library/react`, `@testing-library/user-event`, `jsdom` e `msw`. Em `vitest.config.ts`, `environment: 'jsdom'` para `tests/components/**`.
- Cobertura mínima (`vitest --coverage`, v8): **80%** em `src/features/**/shared`, `src/lib`, `src/features/progresso`, `src/features/plano`; **60%** global.
- Testes obrigatórios:
  - puros: `leitner`, `assuntoProgress`, `gerarPlano`, `shuffle`, `filterConcursos`, `scoring` (nível misto), streak;
  - hook: `useActivitySession` (transições, abandon, retryErrors, idempotência do save) com um adapter fake;
  - componentes: `ConfirmDialog`/`useConfirm`, `ActivitySummaryScreen`, `QueryState`, `AssuntoIndex`.

---

## 4. Testes E2E (Playwright)

### 4.1 Infra
- `@playwright/test`; `playwright.config.ts` com projetos `chromium-desktop` e `mobile` (Pixel 7). `webServer: npm run dev`.
- **Backend:** Supabase local (`supabase start`) + `supabase db reset` com `supabase/seed.sql` de teste (usuário `e2e_user`, 1 concurso com `data_prova` futura, 2 matérias, assuntos, 10 questões, flashcards, flipcards).
- **IA:** Edge Functions de IA com provedor fake quando `LLM_PRIMARY_BASE_URL=mock` (respostas fixas em `_shared/ai/mock.adapter.ts`), para testes determinísticos.
- Fixture `authedPage` faz login via API e reaproveita o `storageState`.
- Scripts: `test:e2e`, `test:e2e:ui`. CI no GitHub Actions: `typecheck → test → build → supabase start → test:e2e`, com upload do trace em falha.

### 4.2 Cenários mínimos
| ID | Fluxo |
| :--- | :--- |
| E2E-01 | Cadastro por nickname → login → logout |
| E2E-02 | Criar concurso manual → converter conteúdo em matéria → criar assunto |
| E2E-03 | StudyWorkspace: marcar assunto como estudado → progresso atualizado na matéria e no concurso |
| E2E-04 | Quiz só pelo teclado (10 questões, embaralhado) → resumo → "Refazer só os erros" |
| E2E-05 | Errar questão → aparece no Caderno de erros → acertar → sai do caderno |
| E2E-06 | Revisões de hoje: item errado fica devido (relógio falso `page.clock` + 1 dia) |
| E2E-07 | Simulado: Modo Foco oculta a sidebar durante a prova e retorna na tela de resultado; sair da aba encerra com status `saida_janela` |
| E2E-08 | Encerrar sessão no meio → confirmação → sessão "Abandonada" no Histórico |
| E2E-09 | Offline ao salvar → banner → volta online → sessão sincronizada |
| E2E-10 | Cronograma: criar plano → itens de hoje no Dashboard → concluir |
| E2E-11 | Excluir questão → Desfazer → questão mantida |
| E2E-12 | Edição não salva ao trocar de assunto → diálogo |
| E2E-13 | Mobile: drawer do menu (Esc fecha) e índice de assuntos em Sheet |
| E2E-14 | Rota inexistente → 404; título da aba por rota |
| E2E-15 | Excluir conta com senha → login falha depois |

- Acessibilidade: `@axe-core/playwright` em Dashboard, Quiz, StudyWorkspace e Perfil, sem violações `serious`/`critical`.

---

## 5. Performance (carregamento)
- `React.lazy` + `Suspense` por rota em `router.tsx`, com fallback `PageSkeleton`.
- `manualChunks` para `react`, `@supabase`, `@radix-ui`, markdown e gráficos.
- **Meta:** chunk inicial < 250 KB gzip, verificado com `vite build` + `rollup-plugin-visualizer` (opcional) e um check de tamanho no CI.

---

## 6. Ordem sugerida
1. Infra de testes (componente + Playwright + seed) e E2E-01/02 como rede de segurança.
2. `src/data/` + `queryKeys`, depois `useActivitySession` + migração das 5 atividades (habilita a spec 09).
3. Quebrar MateriaDetailPage e StudyWorkspace (habilita specs 07 §2.3 e 10 §2/§5).
4. ConcursoFormPage, lazy routes e check de tamanho de arquivo.
5. Demais cenários E2E junto com cada feature das specs 07–10.
