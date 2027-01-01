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
