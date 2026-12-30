# 00 — Visão Geral e Arquitetura (SDD)

## 1. Propósito do Produto

O **xilas-learning** é uma plataforma web para organização e prática ativa de estudos voltados para **concursos públicos**. Ele conecta a gestão do concurso (extraída automaticamente de links via IA e editável via CRUD) com a rotina de estudos por matérias/assuntos e atividades gamificadas (Flashcards, Flipcards, Quiz, Quiz Escrito e Simulado).

## 2. Princípios de Spec-Driven Development (SDD)

1. **Spec como fonte única de verdade:** nenhuma migration, Edge Function ou componente de tela deve ser implementado sem antes refletir uma especificação em `specs/`.
2. **Contratos explícitos:** tipos TypeScript no front-end, payloads das Edge Functions e schema SQL compartilham a mesma nomenclatura e contratos definidos nas specs.
3. **Critérios de aceite verificáveis:** cada regra de negócio possui comportamento esperado claro (especialmente pontuação, temporizadores e encerramento de simulado por perda de foco).
4. **Evolução controlada:** mudanças de requisito devem atualizar primeiro a spec correspondente antes da alteração de código.

## 3. Arquitetura de Alto Nível

```mermaid
flowchart LR
    U[Usuário / Navegador] --> FE[React + TS + Vite\nTailwind + shadcn/ui]
    FE -->|Supabase Auth / PostgREST| SB[(Supabase\nPostgreSQL + RLS)]
    FE -->|JWT + HTTP| EF[Supabase Edge Functions\nDeno / TypeScript]
    EF --> AI[Camada Agnóstica de IA\nAIProvider + Fallback Chain]
    AI -->|LLM_PRIMARY_* / LLM_FALLBACK_*| P1[OpenRouter / OpenAI / Gemini / Anthropic]
    EF -->|Fetch HTML ou PDF via unpdf| WEB[Link do Concurso / Edital PDF]
    EF -->|Service Role / User JWT| SB
```

### 3.1 Responsabilidades por Camada

- **Front-end (`src/`):**
  - Interface responsiva com React 19 + TypeScript estrito, roteamento com React Router e estado assíncrono/cache com TanStack Query.
  - Componentes acessíveis com `shadcn/ui`, estilização Tailwind CSS e ícones `lucide-react`.
  - Validação de formulários com `react-hook-form` + `zod`.
  - Controle local de temporizadores (Flipcards com giro automático, Quiz com tempo, Simulado com tempo fixo e detector de saída de janela).
- **Supabase Database & Auth (`supabase/migrations/`):**
  - Autenticação multi-usuário via Supabase Auth (E-mail/Senha e OAuth Google opcional).
  - Isolamento estrito de dados pessoais via **Row Level Security (RLS)**.
  - Views/RPCs dedicadas para o **Ranking Global** (expondo apenas apelido, avatar e métricas agregadas, respeitando opt-in de privacidade) e para a **Evolução Pessoal**.
- **Supabase Edge Functions (`supabase/functions/`):**
  - Execução segura de chamadas externas (scraping de URLs de concursos) e chamadas a LLMs sem expor chaves de API no cliente.
  - Camada agnóstica de IA (`_shared/ai/`) que abstrai o provedor por variáveis de ambiente.

## 4. Estrutura de Diretórios Planejada

```text
xilas-learning/
├── README.md
├── vercel.json                         # Rewrites SPA (fallback de rotas para /index.html na Vercel)
├── specs/                              # Especificações SDD
│   ├── 00-overview-and-architecture.md
│   ├── 01-database-schema.md
│   ├── 02-ai-and-edge-functions.md
│   ├── 03-features-and-rules.md
│   ├── 04-ui-ux-and-routes.md
│   └── 05-implementation-roadmap.md
├── src/
│   ├── app/                            # Router, providers (Auth, QueryClient, Theme)
│   ├── components/
│   │   ├── ui/                         # Componentes shadcn/ui
│   │   └── layout/                     # AppShell, Sidebar, Header
│   ├── features/
│   │   ├── auth/                       # Login, cadastro, perfil
│   │   ├── concursos/                  # Scraping via link + CRUD de concursos e conteúdos
│   │   ├── estudo/                     # Matérias e assuntos
│   │   ├── atividades/
│   │   │   ├── shared/                 # Seletor matéria/nível, tela de encerramento, engine de pontuação
│   │   │   ├── flashcards/
│   │   │   ├── flipcards/
│   │   │   ├── quiz/
│   │   │   ├── quiz-escrito/
│   │   │   └── simulado/
│   │   └── gamificacao/                # Ranking global e evolução pessoal
│   ├── lib/                            # Cliente Supabase, utils, formatadores
│   └── types/                          # Tipos gerados do Supabase + tipos de domínio
├── supabase/
│   ├── config.toml
│   ├── migrations/                     # Migrations SQL versionadas
│   └── functions/
│       ├── _shared/
│       │   ├── ai/                     # Interface AIProvider + adaptadores
│       │   ├── cors.ts
│       │   └── auth.ts
│       ├── scrape-concurso/
│       ├── generate-activity-content/
│       └── evaluate-written-answer/
└── tests/                              # Testes unitários (Vitest) para regras de domínio
```

## 5. Decisões Arquiteturais Confirmadas

| Decisão | Escolha | Motivo |
| :--- | :--- | :--- |
| Padrão de projeto | SDD (Spec-Driven Development) | Clareza contratual antes de codar |
| Front-end | React + TypeScript + Vite + Tailwind + shadcn/ui + Lucide | Ecossistema moderno, acessível e produtivo |
| Banco e Auth | Supabase (PostgreSQL + Auth + RLS) | Multi-usuário seguro com baixa fricção operacional |
| Scripts de IA | Supabase Edge Functions com interface agnóstica + fallback | Evita vendor lock-in, suporta `LLM_PRIMARY_*`/`LLM_FALLBACK_*` e cadeia resiliente OpenRouter |
| Automação CLI | Scripts `db:*`, `secrets:push` e `functions:deploy` no `package.json` | Padronização operacional alinhada ao `xilas-finance` |
| Gamificação | Ranking global + evolução pessoal | Combina motivação competitiva e acompanhamento individual |
| Hospedagem / Roteamento SPA | Vercel + `vercel.json` (`rewrites` → `/index.html`) | Evita 404 em deep links (ex.: `/estudo`) e reloads de rotas client-side do React Router |
