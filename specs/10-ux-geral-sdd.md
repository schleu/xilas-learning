# 10 — UX Geral (SDD)

Contrato da **Fase 8D**. Cobre **#17** (404 e erro), **#19** (menu mobile como drawer e StudyWorkspace no mobile), **#20** (diálogos de confirmação e desfazer), **#21** (skeletons e estados), **#22** (edição não salva), **#23** (título por página e favicon) e **#24** (filtros de concursos e avatar).

---

## 1. Página 404 e tratamento de erro (#17)

- `router.tsx`: rota `{ path: "*", element: <NotFoundPage /> }` dentro do `AppShell` (autenticado) e fora dele (público).
- `errorElement: <RouteErrorPage />` na rota raiz e nas rotas de feature. Mostra uma mensagem amigável, "Tentar novamente" (`navigate(0)`), "Ir para o Dashboard" e, em dev, o stack.
- `src/components/feedback/ErrorBoundary.tsx` envolvendo o conteúdo do `AppShell`, para que um erro numa página não derrube o menu.
- `QueryClient` com `queryCache: new QueryCache({ onError })` → toast global para erros de query sem tratamento local (`meta: { silent: true }` desliga).
- Slug inexistente (concurso/matéria) → renderiza `NotFoundPage` com contexto ("Matéria não encontrada").

**CA-ERR-UI-01:** `/qualquer-coisa` mostra a 404 com link para o Dashboard. **CA-ERR-UI-02:** um erro de render numa página mantém a sidebar funcional.

---

## 2. Mobile (#19)

### 2.1 Menu como drawer
- Substituir o bloco inline (AppShell.tsx:249-304) por `Sheet` (Radix Dialog com `side="left"`), em `src/components/ui/sheet.tsx`.
- Fecha com `Esc`, com clique no overlay e ao navegar. Tem focus trap e devolve o foco ao botão.
- O botão usa `aria-expanded`, `aria-controls` e `aria-label` dinâmico ("Abrir menu"/"Fechar menu").

### 2.2 StudyWorkspace no mobile (< `lg`)
- O índice de assuntos vira um botão **"Assuntos (N)"** que abre um `Sheet` (bottom/left). O conteúdo vem primeiro na página.
- Ao escolher um assunto: fecha o sheet e faz `scrollIntoView({ behavior: "smooth" })` no título do conteúdo.
- Barra inferior fixa com "‹ Anterior" / "Próximo ›" entre assuntos.

**CA-MOB-01:** em 375 px de largura, escolher um assunto mostra o conteúdo sem rolagem manual (E2E com viewport mobile).

---

## 3. Confirmações e desfazer (#20)

- Componente `ConfirmDialog` (`src/components/ui/confirm-dialog.tsx`) e hook `useConfirm()`, que retorna `confirm({ title, description, confirmLabel, variant: "destructive" }) => Promise<boolean>`.
- Substituir os 7 `window.confirm`: ConcursosPage:271, EstudoPage:547, MateriaDetailPage:998/1272/1435/1674, StudyWorkspace:391.
- **Desfazer** para exclusões de item único (flashcard, flipcard, questão, assunto): remove otimisticamente da UI e mostra um toast `sonner` com "Desfazer" por 6 s. O `delete` real só roda quando o toast fecha sem desfazer (helper `deferredDelete`).
- Exclusões em cascata (concurso, matéria) continuam com `ConfirmDialog`, agora mostrando o que será apagado ("12 assuntos, 80 questões").
- Regra de lint/teste: `grep "window.confirm" src` deve retornar vazio (check no CI).

**CA-CONF-01:** excluir uma questão e clicar em "Desfazer" mantém a questão no banco.

---

## 4. Skeletons e estados (#21)

- `src/components/ui/skeleton.tsx` (shadcn) e composições em `src/components/feedback/`: `CardSkeleton`, `TableSkeleton`, `ListSkeleton`.
- Componente `QueryState` que padroniza `isLoading → skeleton`, `isError → ErrorState (mensagem + Tentar novamente)` e `vazio → EmptyState (ícone, título, CTA)`.
- Aplicar em: Dashboard (todas as seções), ConcursosPage, EstudoPage, MateriaDetailPage (tabelas), StudyWorkspace, RankingPage, AtividadesHub, Histórico, Revisões e Caderno de erros.
- Remover os `animate-pulse` feitos à mão (ConcursosPage e ConcursoEstudoPage:380).

**CA-STATE-01:** nenhuma tela exibe valores zerados enquanto carrega.

---

## 5. Edição não salva (#22)

- Hook `useUnsavedChanges(isDirty)`, que combina `useBlocker` (navegação interna) e `beforeunload`.
- StudyWorkspace: trocar de assunto com `isEditing && isDirty` → `ConfirmDialog` "Descartar alterações?", com as opções **Salvar e continuar** / **Descartar** / **Cancelar**.
- Aplicar também em ConcursoFormPage, EditMateriaModal (fechar o modal) e formulários de item.
- Rascunho automático do editor de conteúdo em `localStorage` (`xilas_draft_<assuntoId>`), restaurado com aviso.

**CA-DIRTY-01:** trocar de assunto com edição pendente pede confirmação; "Salvar e continuar" persiste antes de trocar.

---

## 6. Título por página e favicon (#23)

- Hook `usePageTitle(title)` → `document.title = \`${title} · Xilas Learning\``. Pode usar o `handle.title` das rotas, com um `<RouteTitle />` no `AppShell`; as páginas dinâmicas (concurso/matéria) sobrescrevem com o nome.
- Pasta `public/` com `favicon.svg` (derivado do `XilasLogo`), `favicon.ico`, `apple-touch-icon.png` (180 px) e `<meta name="theme-color">` para claro e escuro em `index.html`.

**CA-TITLE-01:** cada rota tem um título único; a aba mostra o ícone do Xilas.

---

## 7. Filtros de concursos e avatar (#24)

### 7.1 Filtros em `/concursos`
- Busca por título, **Inscrição** (Todas/Feita/Não feita), **Banca** (select com as bancas existentes), **Período da prova** (Próximos 30/90 dias, Passados, Sem data) e ordenação (data da prova, criação, título).
- Estado na URL (`useSearchParams`), para poder compartilhar e voltar sem perder o filtro. Botão "Limpar filtros". Filtragem no cliente (volume pequeno), em função pura `filterConcursos` (testada).

### 7.2 Avatar no Perfil
- Bucket Supabase Storage `avatars` (público para leitura; escrita restrita a `avatars/<uid>/*` por policy).
- Upload com preview, recorte quadrado no cliente (canvas, 256×256, WebP, máx. 2 MB), gravado em `profiles.avatar_url` (coluna já existe).
- Fallback: iniciais do `display_name` sobre a cor derivada do id. Componente `Avatar` usado no AppShell (rodapé) e no Ranking.
- Na exclusão de conta, a Edge `delete-account` remove `avatars/<uid>/`.

**CA-AVT-01:** o avatar enviado aparece no menu e no ranking; outro usuário não consegue sobrescrevê-lo (teste de policy).
