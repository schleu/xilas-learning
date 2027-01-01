# 06 — Especificação de Evoluções v2 (SDD)

Este documento consolida as especificações técnicas e funcionais da **Fase 7 (Evoluções v2)** do **Xilas Learning**, servindo como contrato antes da implementação de migrations, Edge Functions e componentes de interface.

---

## 1. Menu Lateral (`AppShell`)

### 1.1 Identidade Visual e Logomarca
- **Título oficial exibido:** `Xilas Learning` (substitui `xilas-learning` na sidebar desktop, header mobile e `<title>` em `index.html`).
- **Logomarca (`src/components/layout/XilasLogo.tsx`):**
  - Ícone vetorial SVG próprio (marca "X" estilizada com elemento de livro aberto / centelha de aprendizado nas cores primárias do tema).
  - Suporta variante `compact` (apenas o símbolo) e `full` (símbolo + wordmark `Xilas Learning`).

### 1.2 Altura Fixa e Comportamento de Scroll
- A sidebar desktop utiliza `sticky top-0 h-screen` (altura fixa igual à viewport, nunca esticando com o scroll da página).
- A lista de navegação interna (`<nav>`) usa `flex-1 overflow-y-auto`, mantendo o cabeçalho (logo) fixo no topo e o rodapé (usuário, tema, sair) fixo na base.

### 1.3 Modo Recolhido (Fechado) com Tooltip
- Botão de alternância expandir/recolher no cabeçalho/borda da sidebar, com estado persistido em `localStorage` (`xilas_sidebar_collapsed`).
- **Modo Aberto:** largura `w-64`, exibe ícone + rótulo textual de cada rota, controle de tema com texto e botão de ícone `Sair` (com tooltip `"Sair"` sempre ativo).
- **Modo Fechado:** largura `w-16`, exibe **apenas os ícones** centralizados.
- **Tooltips obrigatórios:** todos os itens de navegação (`Dashboard`, `Concursos`, `Estudo`, `Atividades`, `Ranking`, `Configurações`, `Perfil`), além de `Tema Claro`/`Tema Escuro` e `Expandir menu`, devem exibir tooltip no modo fechado ao passar o mouse ou focar via teclado (usando `@radix-ui/react-tooltip` ou componente `Tooltip` em `src/components/ui/tooltip.tsx`). O botão de ícone `Sair` no desktop mantém o tooltip `"Sair"` sempre ativo (aberto e fechado), e o menu mobile exibe rodapé com alternância de tema e botão `Sair` (conforme [`specs/04-ui-ux-and-routes.md`](04-ui-ux-and-routes.md) §2.2 / `CA-AUTH-01`).

---

## 2. Perfil (`PerfilPage` & `profiles`)

### 2.1 Escolha de Atividades Habilitadas
- Nova coluna em `profiles`:
  ```sql
  enabled_activities atividade_tipo[] NOT NULL DEFAULT ARRAY[
    'flashcard', 'flipcard', 'quiz', 'quiz_escrito', 'simulado'
  ]::atividade_tipo[]
  ```
- Na tela `/perfil`, seção **"Atividades que desejo jogar"** com `Switch` individual para cada uma das 5 atividades (`Flashcards`, `Flipcards`, `Quiz`, `Quiz Escrito`, `Simulado`).
- **Regra de validação:** pelo menos **1 atividade** deve permanecer habilitada (impede desativar a última restante).
- **Reflexo no aplicativo:**
  - `AtividadesHubPage` (`/atividades`) exibe apenas os cards das atividades habilitadas no perfil (com link discreto *"Personalizar atividades no Perfil"* caso alguma esteja oculta).
  - Na tabela do **Card do Assunto** (`/estudo/:materiaId`), exibe apenas as atividades habilitadas no perfil (dentre `flashcard`, `flipcard`, `quiz`, `quiz_escrito`).

---

## 3. Atividades (`ActivitySetupCard` e `SimuladoPage`)

### 3.1 Select de Matéria com Caixa de Pesquisa
- Criar componente reutilizável `SearchableSelect` (`src/components/ui/searchable-select.tsx`):
  - Campo de busca interno no topo do dropdown (`placeholder="Pesquisar matéria..."`), filtrando de forma case-insensitive e sem acentos (`normalize("NFD")`).
  - Exibe contagem de itens disponíveis ao lado de cada matéria (ex.: `Direito Constitucional (12)`).

### 3.2 Desativar Matérias e Níveis sem Questões/Itens
- Antes de iniciar qualquer atividade, consultar a contagem real de itens disponíveis agrupados por `(materia_id, nivel)` para o tipo de atividade atual:
  - `flashcard` → tabela `flashcards`
  - `flipcard` → tabela `flipcards`
  - `quiz` e `simulado` → tabela `questoes` filtrando `tipo = 'multipla_escolha'`
  - `quiz_escrito` → tabela `questoes` filtrando `tipo = 'escrita'`
- **Matérias sem itens (`total === 0`):** aparecem **desabilitadas** (`disabled`) no `SearchableSelect` (e na lista de multi-seleção do Simulado), com rótulo `(0 itens)` e estilo visual esmaecido.
- **Níveis sem itens (`countForMateriaAndLevel === 0`):** aparecem **desabilitados** (`disabled`) no select de Nível, indicando `(0)`.
- **Auto-seleção inteligente:** ao trocar a matéria, se o nível atualmente selecionado tiver `0` itens, o componente seleciona automaticamente o primeiro nível disponível com contagem `> 0`. Se nenhuma matéria tiver itens, o botão *Iniciar* permanece desabilitado com orientação para cadastrar/gerar itens em Estudo.

---

## 4. Módulo de Estudo (`EstudoPage` e `MateriaDetailPage`)

### 4.1 Card "Adicionar Matérias e Assuntos" (`EstudoPage`)
- Renomear a aba `"Importar Lista de Texto"` para **`"Importar"`**.
- **Altura fixa do card:** o `Card` de criação/importação deve manter altura fixa consistente no desktop (ex.: `md:h-[290px]` com `overflow-y-auto` interno para a pré-visualização da importação), evitando qualquer deslocamento vertical (*layout shift*) ao alternar entre `"Nova Matéria"` e `"Importar"`.
- **Aba "Nova Matéria" — Quebra de linha fluida para Concurso e Cor:**
  - Organizar o formulário em 2 linhas responsivas limpas:
    - Linha 1: `Nome da Matéria *` e `Descrição` (`grid-cols-1 md:grid-cols-2`).
    - Linha 2: `Concurso (opcional)`, seletor de `Cor` (com swatches confortáveis e `flex-wrap`) e botão `Criar`, usando layout flex/grid fluido que quebra suavemente sem comprimir os campos em telas médias/pequenas.

### 4.2 Card de Matéria (`EstudoPage`)
- **Remover o botão** `"Abrir Assuntos e Banco de Itens"`.
- **O próprio card é clicável** (funciona como link/botão para `/estudo/:materiaId`, com estados de hover/focus claros e `cursor-pointer`). O botão de excluir matéria permanece funcional com `e.stopPropagation()` e `e.preventDefault()`.
- **Informações exibidas no card:**
  - Indicador de cor + **Título** (`nome`)
  - **Descrição** (quando houver, `line-clamp-2`)
  - **Quantidade de assuntos** (ex.: `8 assuntos`)
  - **Quantidade de atividades (total geral)** (soma de `flashcards + flipcards + questoes` da matéria, ex.: `42 atividades`).

### 4.3 Tela da Matéria e Assuntos (`MateriaDetailPage`)

#### 4.3.1 Abas de Flashcard, Flipcard e Questões — Tabela com Editar e Excluir
- Em cada aba (`Flashcards`, `Flipcards`, `Questões`), a listagem de itens cadastrados passa a ser exibida em **Tabela** com as colunas:
  1. **Assunto** (nome do assunto vinculado ou `"Geral"` + breve prévia/tooltip do conteúdo)
  2. **Nível** (badge do nível)
  3. **Editar** (botão somente ícone `Pencil` com tooltip `"Editar"`, abrindo modal `Dialog` pré-preenchido para atualizar o item no Supabase)
  4. **Excluir** (botão somente ícone `Trash2` com tooltip `"Excluir"`, com confirmação)

#### 4.3.2 Importar PDF de Questões em Modal
- Remover a aba dedicada `"Importar PDF de Questões"` da barra de abas.
- Adicionar botão `"Importar PDF"` no cabeçalho/toolbar da página (e também disponível na página `/estudo` para provas completas com múltiplas matérias) que abre um **Modal (`Dialog`)** amplo (`max-w-4xl max-h-[85vh] overflow-y-auto`) contendo upload, extração, revisão de matéria/assunto/nível e salvamento em lote.

#### 4.3.3 Configuração da Geração de Atividades com IA em Modal
- Remover o card permanente `"Configuração da Geração de Atividades com IA"` da aba Assuntos.
- Substituir por um **botão de ícone** (`SlidersHorizontal` ou `Sparkles`/`Settings2`) com tooltip `"Configuração da Geração com IA"` que abre um **Modal (`Dialog`)** onde o usuário define `Quantidade de itens (1–15)` e `Nível padrão` (persistidos no estado/localStorage).

#### 4.3.4 Card do Assunto com Tabela de Atividades
- Cada card de Assunto exibe:
  - **Título** do assunto (e botão de excluir assunto)
  - **Descrição** do assunto
  - **Tabela compacta** com as colunas:
    | Coluna | Descrição |
    | :--- | :--- |
    | **Jogar** | Apenas ícone (`Play`) com tooltip `"Jogar <Atividade> (<Nível>)"`. Desabilitado quando quantidade = `0`. Navega para a atividade com query params `?materia=<id>&assunto=<id>&nivel=<nivel>`. |
    | **Atividade** | Nome da atividade (`Flashcard`, `Flipcard`, `Quiz`, `Quiz Escrito`) — filtrada pelas atividades habilitadas no Perfil. |
    | **Nível** | Nível correspondente (`Iniciante`, `Intermediário`, `Avançado`, `Especialista`) — exibe uma linha por combinação `(atividade, nível)` com itens ou permite selecionar o nível alvo da geração. |
    | **Quantidade** | Quantidade de itens cadastrados para aquele assunto + atividade + nível. |
    | **Gerar novo** | Apenas ícone (`Sparkles`, com spinner `Loader2` durante carregamento) com tooltip `"Gerar novos itens com IA"`, gerando na combinação `(assunto, atividade, nível)` com a quantidade configurada no modal de IA. |

> **Observação de UX da tabela no Card do Assunto:** Para evitar 16 linhas vazias por assunto, cada atividade habilitada exibe:
> - As linhas dos níveis que **já possuem itens (`quantidade > 0`)**, mais
> - Caso nenhum nível possua itens (ou o nível selecionado na config de IA ainda tenha `0`), 1 linha com o nível configurado no modal de IA (`quantidade: 0`, botão *Jogar* desabilitado e botão *Gerar novo* ativo).

---

## 5. Concurso — Verificação de Duplicidade antes do Scrape

### 5.1 Regra de Verificação Prévia (`ConcursoFormPage`)
- Antes de invocar a Edge Function `scrape-concurso` (economizando chamadas de IA e tempo):
  1. **Modo Link (`url`):** normaliza a URL (`trim`, lowercase no host, remove barra final e parâmetros `utm_*`) e consulta na tabela `concursos` do usuário autenticado se já existe registro com `source_url` ou `edital_url` equivalente.
  2. **Modo PDF (`pdf`):** calcula o hash SHA-256 do arquivo no browser (`crypto.subtle.digest("SHA-256", buffer)`) e verifica se já existe concurso do usuário com mesmo hash ou mesmo `pdfFileName` + tamanho em `scraped_metadata`.
  3. **Modo Texto (`texto`):** calcula hash SHA-256 do texto normalizado e verifica em `scraped_metadata`.
- **Comportamento ao detectar duplicidade:**
  - Interrompe o scrape **antes** de chamar a Edge Function.
  - Exibe `Alert` de aviso + toast informando: *"Este concurso já está cadastrado (<Título>)."* com botão direto para **Abrir Concurso Existente** (`/concursos/:id`) e botão secundário opcional *"Extrair novamente mesmo assim"* caso o usuário queira forçar uma nova extração.
- Ao salvar um concurso extraído, persistir `source_hash` e `pdf_file_name` em `scraped_metadata` para futuras verificações.

---

## 6. LLMs — Gemini Env e Roteamento por Função nas Configurações

### 6.1 Variáveis de Ambiente (`.env.example` e Supabase Secrets)
Adicionar suporte explícito por provedor nas Edge Functions, mantendo compatibilidade total com `LLM_PRIMARY_*` e `LLM_FALLBACK_*`:

| Variável | Obrigatória | Exemplo | Descrição |
| :--- | :---: | :--- | :--- |
| `GEMINI_API_KEY` | Opcional* | `AIza...` | Chave da API Google Gemini (AI Studio) |
| `GEMINI_MODEL` | Opcional | `gemini-2.5-flash` | Modelo padrão do preset Gemini Free |
| `GEMINI_BASE_URL` | Opcional | `https://generativelanguage.googleapis.com/v1beta` | Endpoint base Gemini |
| `GROQ_API_KEY` | Opcional | `gsk_...` | Chave da API Groq (preset Groq Free) |
| `GROQ_MODEL` | Opcional | `llama-3.3-70b-versatile` | Modelo padrão Groq Free |
| `OPENROUTER_API_KEY` | Opcional | `sk-or-...` | Chave OpenRouter (presets OpenRouter Free e DeepSeek Free) |
| `OPENROUTER_DEEPSEEK_MODEL` | Opcional | `deepseek/deepseek-chat-v3-0324:free` | Modelo DeepSeek gratuito via OpenRouter (ou `DEEPSEEK_API_KEY` direto) |
| `OPENROUTER_FREE_MODEL` | Opcional | `openrouter/free` | Modelo gratuito padrão OpenRouter |
| `DEEPSEEK_API_KEY` | Opcional | `sk-...` | Chave direta da API DeepSeek (opcional) |
| `DEEPSEEK_MODEL` | Opcional | `deepseek-chat` | Modelo direto DeepSeek |

> \* Pelo menos `LLM_PRIMARY_API_KEY` ou uma das chaves de provedor (`GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `DEEPSEEK_API_KEY`) deve estar configurada nos Secrets do Supabase.

### 6.2 Catálogo de Presets de LLM (`LLMProviderId`)
```ts
export type LLMProviderId =
  | "default"         // Padrão do servidor (LLM_PRIMARY_* -> LLM_FALLBACK_*)
  | "gemini_free"     // Google Gemini Free (GEMINI_API_KEY)
  | "deepseek_free"   // DeepSeek Free (OPENROUTER_API_KEY ou DEEPSEEK_API_KEY)
  | "groq_free"       // Groq Free (GROQ_API_KEY)
  | "openrouter_free" // OpenRouter Free (OPENROUTER_API_KEY)
  | "primary"         // Slot LLM_PRIMARY_*
  | "fallback";       // Slot LLM_FALLBACK_*
```

### 6.3 Funções Configuráveis por Usuário (`LLMTaskKey`)
Nova coluna em `profiles`:
```sql
llm_preferences jsonb NOT NULL DEFAULT '{}'::jsonb
```
Mapa de chaves de função:
| Chave (`LLMTaskKey`) | Rótulo na UI | Edge Function / Contexto | Exemplo de Escolha |
| :--- | :--- | :--- | :--- |
| `scrape_concurso` | Scraping de Concurso (URL / Texto) | `scrape-concurso` (modo link/texto) | Gemini Free |
| `extract_concurso_pdf` | Extração de Concurso (PDF) | `scrape-concurso` (modo PDF) | Gemini Free |
| `generate_activity` | Gerar Atividades (Flashcards / Flipcards) | `generate-activity-content` (`flashcard`, `flipcard`) | DeepSeek Free |
| `generate_questions` | Gerar Questões (Quiz / Quiz Escrito) | `generate-activity-content` (`quiz`, `quiz_escrito`) | Groq Free |
| `evaluate_written` | Avaliar Quiz Escrito | `evaluate-written-answer` | OpenRouter Free |
| `extract_questions_pdf` | Extrair Questões de PDF | `extract-pdf-questions` | Gemini Free |

### 6.4 Área de Configurações (`/configuracoes`)
- Nova rota `/configuracoes` acessível no menu lateral (ícone `Settings`).
- Consulta nova Edge Function leve `list-llm-providers` (autenticada) que retorna quais presets estão **disponíveis** (possuem chave configurada nos Secrets) e o nome do modelo ativo em cada preset — **sem nunca expor chaves de API**.
- Exibe para cada uma das 6 funções um seletor com os presets disponíveis (presets sem chave configurada aparecem desabilitados com indicação *"Chave não configurada no servidor"*).
- Botão **"Salvar Configurações de IA"** persiste em `profiles.llm_preferences`.
- **Resolução na Edge Function (`createAIProviderForTask`):**
  1. Lê `profiles.llm_preferences[taskKey]` do usuário autenticado (ou override opcional no body validado).
  2. Monta um `ChainedAIProvider` colocando a LLM escolhida pelo usuário em **1º lugar**, seguida pela cadeia padrão (`LLM_PRIMARY_*` → `LLM_FALLBACK_*` → rede de segurança OpenRouter) como fallback automático em caso de indisponibilidade/rate-limit.

---

## 7. Importação Inteligente de Questões por PDF (`extract-pdf-questions`)

### 7.1 Identificação de Matéria e Assunto (Híbrida: Heurística + IA)
- O modal de importação de PDF funciona em dois contextos:
  1. **Contexto de Matéria (`/estudo/:materiaId`):** envia `materia_id` / `materia_nome` alvo + lista completa de matérias e assuntos do usuário.
  2. **Contexto Geral (`/estudo`):** permite importar um PDF de **prova completa** (com múltiplas disciplinas, como provas reais de concursos).
- **Pipeline de extração e classificação na Edge Function `extract-pdf-questions`:**
  1. **Extração de texto por página (`unpdf`):** preserva quebras de linha e cabeçalhos de página/seção em vez de colapsar tudo em uma única linha antes da segmentação.
  2. **Detecção heurística de blocos/seções:** identifica cabeçalhos de disciplina comuns em provas brasileiras (ex.: `LÍNGUA PORTUGUESA`, `CONHECIMENTOS BÁSICOS`, `CONHECIMENTOS ESPECÍFICOS`, `NOÇÕES DE DIREITO`, `RACIOCÍNIO LÓGICO`, `TECNOLOGIA DA INFORMAÇÃO`, `ENGENHARIA DE SOFTWARE`, `BANCO DE DADOS`, etc.) e tenta casar por similaridade normalizada com as `materias` e `assuntos` cadastrados pelo usuário.
  3. **Segmentação em janelas (chunking):** provas reais (como os exemplos de Analista de TI, Desenvolvimento de Sistemas e BACEN) ultrapassam facilmente 18.000 caracteres. A função divide o texto em blocos coerentes preservando o texto-base da seção, evitando truncar a segunda metade da prova.
  4. **Classificação via IA (fallback e refinamento):** para cada questão extraída:
     - Se a heurística não identificou com confiança a `materia_id` ou o `assunto_id`, **a IA identifica** e retorna:
       - `materia_id` (UUID de matéria existente do usuário ou `null`) + `materia_sugerida` (nome da disciplina identificada)
       - `assunto_id` (UUID de assunto existente daquela matéria ou `null`) + `assunto_sugerido` (nome do assunto identificado)
       - `origem_classificacao`: `'heuristica' | 'ia'`
     - Suporta questões de múltipla escolha (`a`–`e`), questões com 4 alternativas (sinalizando aviso se faltar `e` ou adaptando) e questões discursivas (`escrita`).
  5. **Revisão e salvamento no Modal:**
     - O usuário pode ajustar `Matéria`, `Assunto` (ou marcar *"Criar matéria/assunto sugerido automaticamente"*) e `Nível` de cada questão antes de clicar em **Salvar Selecionadas**.
     - Se a questão tiver `materia_id === null` e `materia_sugerida` preenchida, o salvamento cria (ou reutiliza pelo nome) a matéria e o assunto automaticamente antes de inserir em `questoes`.

### 7.2 Provas de Referência para Validação (Testes / Benchmark)
A extração e identificação de matéria/assunto deve ser validada contra os layouts típicos dos PDFs de exemplo informados:
1. Analista Administrativo — TI / Desenvolvimento de Sistemas (PCI Concursos `34347461`)
2. Analista de Informática — Desenvolvimento de Sistemas (PCI Concursos `23331291`)
3. Analista de Análise de Sistemas / Desenvolvimento de Sistemas Tipo 1 (PCI Concursos `24560591`)
4. BACEN 2013 Prova Objetiva (PCI Concursos `19794198` — `bacen13_001_01.pdf`)

---

## 8. Critérios de Aceite v2

- **CA-07 (Menu Lateral):** Sidebar exibe logo SVG própria + título `Xilas Learning`, possui altura fixa (`h-screen`) e alterna para modo recolhido exibindo apenas ícones com tooltip.
- **CA-08 (Perfil → Atividades):** Desabilitar uma atividade no Perfil oculta-a no Hub de Atividades e na tabela dos cards de Assunto; ao menos 1 atividade permanece obrigatória.
- **CA-09 (Select de Matéria e Desativação):** `ActivitySetupCard` (e Simulado) oferece busca no select de Matéria e desabilita matérias e níveis com 0 itens para aquela atividade.
- **CA-10 (Estudo — Matérias):** Aba renomeada para `"Importar"`, card de adição com altura fixa sem pulo de layout, campos Concurso/Cor com quebra fluida, card de matéria clicável sem botão interno exibindo título, descrição, qtd de assuntos e qtd total de atividades.
- **CA-11 (Estudo — Assunto):** Abas Flashcard/Flipcard/Questões em tabela (`Assunto`, `Nível`, `Editar`, `Excluir`); Importar PDF e Config de IA em modais; Card do Assunto com tabela (`Jogar`, `Atividade`, `Nível`, `Quantidade`, `Gerar novo`) usando ícones com tooltip.
- **CA-12 (Concurso Duplicado):** Tentar fazer scrape de URL ou PDF já cadastrado exibe aviso com link para o concurso existente sem disparar chamada à IA.
- **CA-13 (LLMs e Configurações):** `.env.example` e `_shared/ai/factory.ts` suportam `GEMINI_API_KEY` (além de Groq/OpenRouter/DeepSeek); `/configuracoes` permite escolher a LLM para cada uma das 6 funções e as Edge Functions respeitam a escolha com fallback resiliente.
- **CA-14 (PDF Questões — Matéria/Assunto):** `extract-pdf-questions` identifica matéria e assunto (via heurística e fallback IA), retorna sugestões editáveis no modal e cria matérias/assuntos novos sob demanda ao salvar.
