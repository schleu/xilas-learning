---
name: pesquisar-concursos-ti
description: >-
  Pesquisa na internet concursos públicos novos, previstos ou em rumor para a
  área de TI no Brasil, classifica concursos sem edital com status "rumor",
  compara com o catálogo do xilas-learning e sinaliza rumores que ganharam
  edital. Use quando o usuário pedir para procurar novos concursos de TI, rodar o
  radar de concursos ou atualizar oportunidades na área de tecnologia.
---

# Pesquisar Concursos de TI

Descobre oportunidades novas de concursos públicos de TI, evita duplicatas em
relação ao banco do **xilas-learning** e prepara a saída estruturada para as
skills `destrinchar-edital` e `cadastrar-plataforma-xilas`.

Consulte [fontes-e-criterios.md](./references/fontes-e-criterios.md) para queries
recomendadas, palavras-chave de cargos e contrato JSON de saída.

## Fluxo

1. **Consultar o catálogo atual** (projeto Supabase `opziientcogefbivmdob`)
   via `supabase_mcp` `execute_sql`:
   ```sql
   select id, titulo, status, banca_examinadora, data_prova, edital_url, source_url
   from public.concursos
   order by updated_at desc;
   ```
   Guarde títulos, URLs e registros com `status = 'rumor'` para detectar
   novidades ou publicação de edital.

2. **Pesquisar na web** usando `search_web` em fontes confiáveis brasileiras
   (PCI Concursos, Folha Dirigida / QConcursos, Estratégia Concursos, Gran
   Cursos, Direção Concursos, bancas FGV/Cebraspe/FCC/Cesgranrio/Vunesp e DOU),
   priorizando o ano corrente e cargos de TI.

3. **Classificar cada concurso encontrado**:
   - **Sem edital publicado** (anunciado, autorizado, comissão formada, banca
     escolhida ou notícia de previsão) → **obrigatório `status: "rumor"`**.
   - **Edital oficial publicado** → `status: "edital_publicado"` (ou
     `"inscricoes_abertas"` se o prazo estiver vigente).
   - **Nunca invente datas, taxas, vagas ou links.** Use `null` quando a fonte
     não informar.

4. **Reconciliar com o banco**:
   - Novo sem edital → marcar para cadastro em `rumor` via
     `cadastrar-plataforma-xilas`.
   - Novo com edital → acionar `destrinchar-edital` e depois
     `cadastrar-plataforma-xilas`.
   - `rumor` já cadastrado que agora tem edital → sinalizar explicitamente em
     `rumores_atualizados` e acionar `destrinchar-edital` para promover o
     registro.

5. **Validar a saída** antes de concluir:
   - Todo item sem `edital_url` oficial deve ter `status: "rumor"`.
   - Todo item deve ter `source_url` real e verificável (HTTP/HTTPS).
   - Entregar resumo enxuto em Markdown + bloco JSON seguindo o schema de
     referência.
