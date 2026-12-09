# xilas-learning

Aplicação web de estudos com foco em **concursos públicos**, construída seguindo **SDD (Spec-Driven Development)**.

## Stack Tecnológica

- **Front-end:** React + TypeScript + Vite + Tailwind CSS + shadcn/ui + Lucide Icons
- **Banco de Dados & Autenticação:** Supabase (PostgreSQL + Row Level Security + Supabase Auth)
- **Scripts de IA & Automação:** Supabase Edge Functions (Deno / TypeScript) com **camada agnóstica de IA** (`gemini`, `openai`, `anthropic`, `openai_compatible`)
- **Padrão de Projeto:** SDD (Spec-Driven Development) — especificações versionadas em [`specs/`](specs/)

## Funcionalidades Implementadas

- **Concursos:** importação automática via link com scraping por IA (`scrape-concurso`) + fallback de texto + CRUD completo (Descrição, Valor, Data da prova, Data da inscrição, Inscrição feita?, Edital, Banca examinadora, Conteúdos programáticos **Geral** e **Específico**) + conversão de conteúdo em Matéria.
- **Estudo:** CRUD de Matérias e Assuntos (Título e Descrição) + banco de Flashcards, Flipcards e Questões (múltipla escolha `a`–`e` e escrita) com criação manual ou geração assistida por IA (`generate-activity-content`).
- **Atividades** (todas exigindo Matéria + Nível e finalizando na Tela de Encerramento com quantidade de acertos):
  - **Flashcards:** assunto + tópicos em poucas palavras.
  - **Flipcards:** pergunta na frente e resposta no verso, com giro automático habilitável/desabilitável e aba de configuração do tempo do giro.
  - **Quiz:** 1 pergunta, 5 opções (`a`, `b`, `c`, `d`, `e`), pontuação com tempo ou sem tempo.
  - **Quiz Escrito:** 1 pergunta discursiva com avaliação via IA (`evaluate-written-answer`).
  - **Simulado:** conjunto de quizzes com configuração de quantidade de perguntas e tempo fixo, **encerramento imediato ao sair da aba/janela** exibindo o resultado e **pontuação sem tempo** (valor fixo por questão).
- **Gamificação:** multiplicadores de pontos por nível, versão com tempo (decaimento progressivo até piso de 30%) e sem tempo (fixo), **Ranking Global** (Geral, 30 dias, 7 dias com opt-in no perfil) e **Evolução Pessoal** por matéria e nível.

## Setup Local

1. **Instalar dependências:**
   ```bash
   npm install
   ```
2. **Configurar variáveis de ambiente do front-end:**
   Copie `.env.example` para `.env` e preencha:
   ```env
   VITE_SUPABASE_URL=https://seu-projeto.supabase.co
   VITE_SUPABASE_ANON_KEY=sua-chave-anon-publica
   ```
3. **Aplicar a migration no Supabase:**
   Execute [`supabase/migrations/202612070001_initial_schema.sql`](supabase/migrations/202612070001_initial_schema.sql) no SQL Editor do Supabase ou via CLI (`supabase db push`).
4. **Configurar secrets de IA (Primary + Fallback) e publicar as Edge Functions:**
   ```bash
   npx.cmd supabase secrets set --env-file .env
   npx.cmd supabase functions deploy scrape-concurso
   npx.cmd supabase functions deploy evaluate-written-answer
   npx.cmd supabase functions deploy generate-activity-content
   ```
   > As Edge Functions usam `LLM_PRIMARY_*` como provedor principal e acionam automaticamente `LLM_FALLBACK_*` caso o primário falhe (timeout, rate limit, erro HTTP ou JSON inválido). O adaptador é inferido automaticamente pela `BASE_URL` (OpenAI-compatible, Gemini ou Anthropic).
5. **Rodar em desenvolvimento / testar / buildar:**
   ```bash
   npm run dev
   npm test
   npm run typecheck
   npm run build
   ```

## Índice de Especificações (SDD)

| Documento | Escopo |
| :--- | :--- |
| [`specs/00-overview-and-architecture.md`](specs/00-overview-and-architecture.md) | Visão do produto, arquitetura do sistema e estrutura de pastas |
| [`specs/01-database-schema.md`](specs/01-database-schema.md) | Modelo relacional PostgreSQL/Supabase, índices, RLS e RPCs |
| [`specs/02-ai-and-edge-functions.md`](specs/02-ai-and-edge-functions.md) | Interface agnóstica de IA e contratos das Edge Functions |
| [`specs/03-features-and-rules.md`](specs/03-features-and-rules.md) | Regras de negócio, fórmulas de pontuação e critérios de aceite |
| [`specs/04-ui-ux-and-routes.md`](specs/04-ui-ux-and-routes.md) | Mapa de rotas, fluxos de tela e componentes |
| [`specs/05-implementation-roadmap.md`](specs/05-implementation-roadmap.md) | Fases de implementação e checklists |
