# Contrato de Schema — xilas-learning (Catálogo Geral)

Projeto Supabase: **`opziientcogefbivmdob`**.
Todas as tabelas abaixo são **somente leitura** para `authenticated` (escrita
exclusiva via `service_role` ou Supabase MCP).

## Enums

- `concurso_status`: `'rumor' | 'previsto' | 'edital_publicado' | 'inscricoes_abertas' | 'em_andamento' | 'arquivado'`
- `conteudo_tipo`: `'geral' | 'especifico'`
- `atividade_nivel`: `'iniciante' | 'intermediario' | 'avancado' | 'especialista'`
- `questao_tipo`: `'multipla_escolha' | 'certo_errado' | 'escrita'`

## Tabelas principais

| Tabela | Colunas-chave | Regras |
| :--- | :--- | :--- |
| `concursos` | `id`, `titulo`, `descricao`, `status`, `area`, `vagas_imediatas`, `vagas_cr`, `vagas_resumo`, `valor`, `data_prova`, `horario_prova`, `tempo_prova`, `data_inscricao_inicio`, `data_inscricao_fim`, `edital_url`, `edital_resumo`, `criterios_desempate`, `banca_examinadora`, `source_url`, `scraped_metadata` | Sem edital → `status = 'rumor'`. Base de provas anteriores → `status = 'arquivado'`. |
| `conteudos_programaticos` | `id`, `concurso_id`, `tipo`, `titulo`, `descricao`, `materia_id`, `preparar_ia`, `preparar_ia_solicitado_em`, `ordem` | `tipo` em `'geral' \| 'especifico'`. |
| `materias` | `id`, `concurso_id` (opcional), `nome`, `descricao`, `cor` | Reutilize matérias existentes por nome normalizado antes de criar nova. |
| `assuntos` | `id`, `materia_id`, `codigo`, `titulo`, `descricao`, `resumo`, `conteudo_completo`, `referencias` (jsonb), `videos` (jsonb), `ordem` | `referencias`: `StudyReference[]`; `videos`: `StudyVideo[]` com `youtube_id` (11 chars) e `canal` obrigatório. |
| `provas` | `id`, `concurso_id`, `titulo`, `ano`, `orgao`, `cargo`, `banca_examinadora`, `tipo_caderno`, `prova_url`, `gabarito_url`, `source_url` (NOT NULL), `metadata` (jsonb) | Trigger `trg_provas_concurso_arquivado` exige `concurso.status = 'arquivado'`. |
| `flashcards` | `id`, `materia_id`, `assunto_id`, `nivel`, `topicos` (`text[]`, min 1) | — |
| `flipcards` | `id`, `materia_id`, `assunto_id`, `nivel`, `pergunta`, `resposta` | — |
| `questoes` | `id`, `materia_id`, `assunto_id`, `prova_id`, `numero_questao`, `tipo`, `nivel`, `enunciado`, `alternativas` (jsonb), `gabarito_opcao`, `resposta_esperada`, `explicacao` | Índice único `(prova_id, numero_questao)` quando ambos não são nulos. |

## Chaves de bundle aceitas por `scripts/import-batch.mjs`

```json
{
  "concursos": [{ "key": "...", "titulo": "...", "status": "..." }],
  "conteudos_programaticos": [{ "concurso_key": "...", "tipo": "geral", "titulo": "...", "ordem": 0 }],
  "materias": [{ "key": "...", "nome": "...", "cor": "#3b82f6" }],
  "assuntos": [{ "key": "...", "materia_nome": "...", "titulo": "...", "resumo": "...", "conteudo_completo": "...", "referencias": [], "videos": [] }],
  "provas": [{ "key": "...", "concurso_key": "...", "titulo": "...", "source_url": "https://..." }],
  "flashcards": [{ "materia_nome": "...", "assunto_titulo": "...", "nivel": "iniciante", "topicos": ["..."] }],
  "flipcards": [{ "materia_nome": "...", "assunto_titulo": "...", "nivel": "iniciante", "pergunta": "...", "resposta": "..." }],
  "questoes": [{ "materia_nome": "...", "assunto_titulo": "...", "prova_key": "...", "numero_questao": 1, "tipo": "multipla_escolha", "nivel": "intermediario", "enunciado": "...", "alternativas": {}, "gabarito_opcao": "a" }]
}
```
