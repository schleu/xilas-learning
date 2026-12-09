# 02 — Camada Agnóstica de IA e Supabase Edge Functions

## 1. Arquitetura Agnóstica de IA (`supabase/functions/_shared/ai/`)

Todas as operações de IA rodam exclusivamente em **Supabase Edge Functions** (Deno + TypeScript) usando uma interface desacoplada de provedor.

### 1.1 Variáveis de Ambiente

| Variável | Obrigatória | Exemplo | Descrição |
| :--- | :--- | :--- | :--- |
| `LLM_PRIMARY_BASE_URL` | Sim | `https://api.openai.com/v1` | Endpoint base do provedor LLM primário (infere o adaptador automaticamente; padrão OpenAI-compatible) |
| `LLM_PRIMARY_MODEL` | Sim | `gpt-4o-mini` / `gemini-2.5-flash` | Modelo primário utilizado |
| `LLM_PRIMARY_API_KEY` | Sim | `sk-...` / `AIza...` | Chave secreta primária armazenada nos Secrets do Supabase |
| `LLM_FALLBACK_BASE_URL` | Opcional | `https://api.groq.com/openai/v1` | Endpoint base do provedor de fallback acionado automaticamente se o primário falhar |
| `LLM_FALLBACK_MODEL` | Opcional | `llama-3.3-70b-versatile` | Modelo de fallback |
| `LLM_FALLBACK_API_KEY` | Opcional | `gsk_...` | Chave secreta de fallback |
| `LLM_PRIMARY_PROVIDER` / `LLM_FALLBACK_PROVIDER` | Opcional | `openai_compatible` \| `openai` \| `gemini` \| `anthropic` | Sobrescreve a detecção automática pela `BASE_URL` |
| `LLM_PRIMARY_TIMEOUT_MS` | Opcional | `45000` | Timeout padrão por requisição |
| `GEMINI_API_KEY` | Opcional | `AIza...` | Chave dedicada Google Gemini (preset `gemini_free`) |
| `GEMINI_MODEL` | Opcional | `gemini-2.5-flash` | Modelo padrão para o preset `gemini_free` |
| `GEMINI_BASE_URL` | Opcional | `https://generativelanguage.googleapis.com/v1beta` | Endpoint base Gemini |
| `GROQ_API_KEY` / `GROQ_MODEL` | Opcional | `gsk_...` / `llama-3.3-70b-versatile` | Credenciais dedicadas para o preset `groq_free` |
| `OPENROUTER_API_KEY` / `OPENROUTER_FREE_MODEL` / `OPENROUTER_DEEPSEEK_MODEL` | Opcional | `sk-or-...` | Credenciais OpenRouter para presets `openrouter_free` e `deepseek_free` |
| `DEEPSEEK_API_KEY` / `DEEPSEEK_MODEL` | Opcional | `sk-...` / `deepseek-chat` | Credenciais diretas opcionais para DeepSeek |

### 1.1.1 Seleção de LLM por Função (`profiles.llm_preferences`)
O usuário pode configurar em `/configuracoes` qual preset de LLM (`default`, `gemini_free`, `deepseek_free`, `groq_free`, `openrouter_free`, `primary`, `fallback`) utilizar para cada função (`scrape_concurso`, `extract_concurso_pdf`, `generate_activity`, `generate_questions`, `evaluate_written`, `extract_questions_pdf`). A fábrica `createAIProviderForTask(taskKey, userId)` posiciona a LLM escolhida como primeira tentativa e mantém a cadeia padrão como fallback resiliente. A Edge Function `list-llm-providers` informa ao front-end quais presets possuem chave configurada no servidor sem expor segredos.

### 1.2 Contrato da Interface `AIProvider`

```ts
export interface AIGenerateRequest {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
}

export interface AIStructuredRequest<T> extends AIGenerateRequest {
  schemaName: string;
  jsonSchema: Record<string, unknown>;
  parse: (raw: unknown) => T; // validação Zod no runtime
}

export interface AIProvider {
  readonly name: string;
  generateText(req: AIGenerateRequest): Promise<string>;
  generateStructured<T>(req: AIStructuredRequest<T>): Promise<T>;
}
```

### 1.3 Adaptadores e Cadeia de Fallback (`ChainedAIProvider`)
- `gemini.adapter.ts` — usa `responseMimeType: "application/json"` + `responseSchema`.
- `openai.adapter.ts` — reutilizado por `openai` e `openai_compatible` (OpenRouter, Groq, etc.). Injeta o JSON Schema no `systemPrompt`, envia headers `HTTP-Referer` e `X-Title` para `openrouter.ai` e evita `response_format: { type: "json_object" }` no OpenRouter para máxima compatibilidade com modelos gratuitos.
- `anthropic.adapter.ts` — usa `tool_choice` com input schema para saída estruturada confiável.
- `factory.ts` — monta um `ChainedAIProvider` na seguinte ordem:
  1. `LLM_PRIMARY_*` (`LLM_PRIMARY_BASE_URL`, `LLM_PRIMARY_MODEL`, `LLM_PRIMARY_API_KEY`)
  2. `LLM_FALLBACK_*` (`LLM_FALLBACK_BASE_URL`, `LLM_FALLBACK_MODEL`, `LLM_FALLBACK_API_KEY`)
  3. **Rede de segurança OpenRouter:** quando a `BASE_URL` aponta para `openrouter.ai`, adiciona automaticamente `openrouter/free`, `nvidia/nemotron-3.5-lightning:free`, `inclusionai/ling-3.2-flash:free`, `baidu/ernie-5.5-flash-preview:free`, `nvidia/nemotron-3.5-super-vl:free`, `google/gemma-4-31b-it:free` e `google/gemma-4-26b-a4b-it:free` como tentativas extras caso o modelo configurado retorne 404/429/5xx.

## 2. Segurança e Padrão das Edge Functions

Todas as Edge Functions devem:
1. Responder `OPTIONS` com cabeçalhos CORS apropriados (`_shared/cors.ts`).
2. Exigir cabeçalho `Authorization: Bearer <supabase-jwt>` e validar o usuário autenticado via `supabase.auth.getUser()`.
3. Validar o body de entrada com **Zod**.
4. Retornar JSON padronizado:
   - Sucesso: `{ ok: true, data: ... }`
   - Erro: `{ ok: false, error: { code: string, message: string, details?: unknown } }`

---

## 3. Edge Function: `scrape-concurso`

Extrai automaticamente as informações de um concurso a partir de um **link** informado pelo usuário.

### 3.1 Endpoint
`POST /functions/v1/scrape-concurso`

### 3.2 Request
```json
{
  "url": "https://exemplo.com.br/concurso-trf-2026",
  "pdfBase64": "Opcional: arquivo .pdf enviado pelo usuário em base64",
  "pdfFileName": "edital.pdf",
  "rawTextFallback": "Opcional: texto colado pelo usuário caso o site bloqueie scraping"
}
```

### 3.3 Fluxo Interno
1. **Validação anti-SSRF:** aceita apenas `http://` ou `https://`; bloqueia `localhost`, IPs privados (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`) e endereços não-roteáveis.
2. **Coleta de conteúdo (URL HTML, URL PDF ou Upload `.pdf`):**
   - **Upload `.pdf` (`pdfBase64`) ou URL `.pdf` (`application/pdf`):** extrai texto com `unpdf` (`extractText`, até 15 MB). Se o PDF for escaneado em imagem sem texto, retorna `PDF_SCANNED_OR_EMPTY`.
   - **URL HTML:** faz `fetch` com timeout de 20s (até 2 MB), remove `<script>`, `<style>`, comentários e tags, e extrai links `.pdf`.
   - **Seleção inteligente de trechos:** para editais extensos (> 18.000 caracteres), combina o cabeçalho inicial com janelas de texto ao redor de termos-chave (`será realizada`, `horário`, `duração`, `tempo de prova`, `critérios de desempate`, `conteúdo programático`, `conhecimentos gerais`, `conhecimentos específicos`).
3. **Extração estruturada via `AIProvider.generateStructured`:** extrai os campos do concurso — incluindo **data da prova (interpretando datas por extenso após termos como "será realizada")**, **horário da prova**, **tempo para realização da prova**, **critérios de desempate** e **conteúdos programáticos (Geral e Específico)** — com coerção resiliente no Zod.
4. **Retorno de rascunho:** devolve os dados estruturados para o front-end abrir no formulário de revisão/edição antes da confirmação no banco.
5. **Tratamento de erro no cliente (`src/lib/edgeFunctions.ts`):** lê o corpo JSON de `FunctionsHttpError.context` para exibir a mensagem real da Edge Function no toast.

### 3.4 Response (`data`)
```json
{
  "titulo": "Concurso TRF 1ª Região - Analista Judiciário",
  "descricao": "Concurso público para provimento de cargos de nível superior...",
  "valor": 120.00,
  "data_prova": "2026-09-20",
  "data_inscricao_inicio": "2026-06-01",
  "data_inscricao_fim": "2026-07-15",
  "edital_url": "https://exemplo.com.br/edital.pdf",
  "banca_examinadora": "FGV",
  "source_url": "https://exemplo.com.br/concurso-trf-2026",
  "conteudos_programaticos": {
    "geral": [
      { "titulo": "Língua Portuguesa", "descricao": "Interpretação de texto, sintaxe..." },
      { "titulo": "Raciocínio Lógico", "descricao": "Proposições, tabelas-verdade..." }
    ],
    "especifico": [
      { "titulo": "Direito Constitucional", "descricao": "Direitos e garantias fundamentais..." },
      { "titulo": "Direito Administrativo", "descricao": "Atos administrativos, licitações..." }
    ]
  },
  "warnings": [
    "Data exata de início das inscrições não encontrada no link; revise antes de salvar."
  ]
}
```

---

## 4. Edge Function: `evaluate-written-answer`

Avalia a resposta discursiva enviada pelo usuário na atividade **Quiz Escrito**.

### 4.1 Endpoint
`POST /functions/v1/evaluate-written-answer`

### 4.2 Request
```json
{
  "enunciado": "Explique o princípio da legalidade na Administração Pública.",
  "resposta_esperada": "A Administração Pública só pode fazer o que a lei autoriza ou determina, diferentemente do particular que pode fazer tudo que a lei não proíbe.",
  "resposta_usuario": "O servidor público só pode agir conforme previsto em lei.",
  "nivel": "intermediario"
}
```

### 4.3 Response (`data`)
```json
{
  "veredito": "correta",
  "acertou": true,
  "score_percentual": 85,
  "feedback": "Boa resposta! Você capturou o núcleo do princípio da legalidade administrativa. Para ficar completa, mencione a diferença em relação aos particulares.",
  "pontos_acertados": ["Vinculação da atuação administrativa à previsão legal"],
  "pontos_faltantes": ["Contraste com a legalidade para particulares"]
}
```

### 4.4 Critério de Acerto
- `score_percentual >= 70` → `veredito = "correta"`, `acertou = true`.
- `40 <= score_percentual < 70` → `veredito = "parcial"`, `acertou = false` (pode conceder pontuação proporcional ou 0 conforme regra da Spec 03 — definido na Spec 03).
- `score_percentual < 40` → `veredito = "incorreta"`, `acertou = false`.

---

## 5. Edge Function: `generate-activity-content`

Gera itens de estudo (Flashcards, Flipcards ou Questões) assistidos por IA com base na matéria, assunto e nível cadastrados pelo usuário.

### 5.1 Endpoint
`POST /functions/v1/generate-activity-content`

### 5.2 Request
```json
{
  "tipo": "flashcard | flipcard | quiz | quiz_escrito",
  "materia_nome": "Direito Constitucional",
  "assunto_titulo": "Direitos Fundamentais",
  "assunto_descricao": "Art. 5º da Constituição Federal...",
  "nivel": "avancado",
  "quantidade": 5,
  "existing_items": ["Pergunta já cadastrada 1..."]
}
```

### 5.3 Regras de Saída e Não-Duplicação
- O usuário informa a `quantidade` desejada (`1` a `15`).
- **Não repetir perguntas iguais:** a função recebe `existing_items` (perguntas/tópicos já cadastrados), instrui a IA a nunca gerar perguntas idênticas (questões similares sob novo ângulo são permitidas) e aplica deduplicação determinística por texto normalizado.
- **`flashcard`:** gera `topicos` curtos com **no máximo 6 palavras por tópico** (3 a 5 tópicos por card), respeitando a regra de "tópicos em poucas palavras".
- **`flipcard`:** gera pares objetivos de `pergunta` e `resposta`.
- **`quiz`:** gera `enunciado`, exatamente **5 alternativas (`a`, `b`, `c`, `d`, `e`)**, `gabarito_opcao` e `explicacao`.
- **`quiz_escrito`:** gera `enunciado`, `resposta_esperada` e `explicacao`.

---

## 6. Edge Function: `extract-pdf-questions`

Extrai e classifica questões a partir de um arquivo `.pdf` enviado no módulo de Estudo (tanto dentro de uma matéria específica quanto de uma prova completa com múltiplas matérias).

### 6.1 Endpoint
`POST /functions/v1/extract-pdf-questions`

### 6.2 Request
```json
{
  "pdfBase64": "...",
  "pdfFileName": "prova-dataprev.pdf",
  "materia_id": "uuid-opcional",
  "materia_nome": "Língua Portuguesa (opcional em prova completa)",
  "materias": [
    {
      "id": "uuid-m1",
      "nome": "Língua Portuguesa",
      "assuntos": [{ "id": "uuid-a1", "titulo": "Interpretação de textos" }]
    }
  ],
  "assuntos": [
    { "id": "uuid-a1", "titulo": "Interpretação de textos" }
  ]
}
```

### 6.3 Fluxo de Identificação de Matéria e Assunto
1. **Heurística estrutural:** detecta cabeçalhos de disciplina/seção no texto extraído por página (`unpdf`) e cruza com as matérias/assuntos já cadastrados do usuário.
2. **Fallback via IA:** quando a matéria ou o assunto não são identificados com confiança pela heurística, a IA classifica cada questão preenchendo `materia_id`/`materia_sugerida` e `assunto_id`/`assunto_sugerido`.

### 6.4 Response (`data`)
Retorna lista `items` de questões extraídas e classificadas (`tipo: multipla_escolha | escrita`, `nivel`, `materia_id`, `materia_sugerida`, `assunto_id`, `assunto_sugerido`, `origem_classificacao`, `enunciado`, `alternativas` a–e, `gabarito_opcao`, `resposta_esperada`, `explicacao`) para revisão no modal e salvamento em lote.

---

## 7. Edge Function: `list-llm-providers`

Retorna o catálogo de presets de LLM suportados e indica quais possuem chave configurada nos Secrets do Supabase (`available: boolean`, `model: string`), sem expor chaves de API. Utilizada pela tela `/configuracoes`.
