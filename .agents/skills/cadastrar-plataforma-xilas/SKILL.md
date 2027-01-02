---
name: cadastrar-plataforma-xilas
description: >-
  Cadastra e atualiza dados no catálogo compartilhado do Supabase do
  xilas-learning (concursos, conteúdos programáticos, matérias, assuntos,
  provas, flashcards, flipcards e questões) com validação de integridade,
  deduplicação e vínculo obrigatório de provas e questões. Use sempre que for
  gravar resultados das skills de pesquisa, edital, conteúdo ou provas na
  plataforma.
---

# Cadastrar na Plataforma xilas-learning

Única camada de gravação idempotente no catálogo compartilhado do projeto
Supabase **`opziientcogefbivmdob`**.

Consulte [schema-contract.md](./references/schema-contract.md) para detalhes
de colunas, enums, JSONB e constraints.

## Escolha da estratégia de gravação

- **Operações pequenas / pontuais** (1 concurso, poucos assuntos ou atualização
  de rumor): use `supabase_mcp` `execute_sql` com checagem prévia de duplicata
  e escape seguro de strings (preferir dollar-quoting `$$...$$`).
- **Lotes médios/grandes** (edital completo, vários assuntos, provas com
  dezenas de questões): grave um JSON temporário e execute:
  ```powershell
  node .agents/skills/cadastrar-plataforma-xilas/scripts/import-batch.mjs --input <caminho.json> --dry-run
  node .agents/skills/cadastrar-plataforma-xilas/scripts/import-batch.mjs --input <caminho.json>
  ```
  O script lê `VITE_SUPABASE_URL` / `SUPABASE_URL` e
  `SUPABASE_SERVICE_ROLE_KEY` do ambiente ou de `.env` (sem imprimir segredos).
  Se `SUPABASE_SERVICE_ROLE_KEY` não estiver configurada localmente, divida os
  inserts em chamadas menores via `supabase_mcp` `execute_sql`.

## Regras obrigatórias de integridade

1. **Concursos sem edital:** devem ser gravados com `status = 'rumor'`.
2. **Provas de concurso (obrigatório):**
   - `source_url` deve ser uma URL não vazia de onde a prova foi encontrada.
   - `concurso_id` deve apontar para um concurso com **`status = 'arquivado'`**
     (o trigger `trg_provas_concurso_arquivado` também bloqueia no banco). Se
     não existir, crie primeiro o concurso em modo `arquivado`.
3. **Questões vindas de provas (obrigatório):**
   - Devem preencher `prova_id` e `numero_questao`.
   - Deduplicação natural por `(prova_id, numero_questao)`.
4. **Formatos de questão permitidos (`questoes_tipo_consistencia`):**
   - `multipla_escolha`: `alternativas` com `a`, `b`, `c`, `d` (e `e` opcional)
     e `gabarito_opcao` apontando para chave preenchida.
   - `certo_errado`: `gabarito_opcao` em `'c'` ou `'e'` (`alternativas` pode
     ser `null` ou conter `c` e `e`).
   - `escrita`: `resposta_esperada` obrigatória.
5. **Material de estudo em `assuntos`:**
   - Respeite `referencias` (`StudyReference[]`) e `videos` (`StudyVideo[]`)
     com `canal` (créditos) e `youtube_id` de 11 caracteres.
6. **Fila `preparar_ia`:** ao finalizar o cadastro do conteúdo solicitado,
   atualize `conteudos_programaticos.preparar_ia = false`.

## Validação pós-escrita

Sempre confirme o resultado com uma consulta de contagem/integridade:

```sql
select
  (select count(*) from public.concursos) as concursos,
  (select count(*) from public.provas) as provas,
  (select count(*) from public.provas p join public.concursos c on c.id = p.concurso_id where c.status <> 'arquivado') as provas_invalidas,
  (select count(*) from public.questoes where prova_id is not null) as questoes_de_prova;
```

`provas_invalidas` deve ser sempre `0`. Informe ao usuário os IDs criados,
registros atualizados e itens ignorados por duplicidade.
