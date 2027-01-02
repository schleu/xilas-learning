---
name: destrinchar-edital
description: >-
  Lê e extrai informações estruturadas de editais de concursos públicos (URL
  web, PDF remoto ou PDF local), coletando data e horário da prova, taxa,
  vagas, inscrições, banca, critérios de desempate e conteúdo programático
  separado em geral e específico. Use quando o usuário fornecer um link/arquivo
  de edital ou quando um concurso de TI precisar ser detalhado antes de
  cadastrar no xilas-learning.
---

# Destrinchar Edital

Extrai todos os dados relevantes de um edital oficial e produz um payload
pronto para `cadastrar-plataforma-xilas`.

Consulte [edital-payload.md](./references/edital-payload.md) para o mapeamento
exato de campos e checklist de extração.

## Fluxo

1. **Identificar a fonte e o cargo alvo**:
   - Receba `edital_url` (PDF ou página) e/ou caminho local de PDF.
   - Se houver vários cargos, confirme ou filtre pelo(s) cargo(s) de **TI**
     solicitado(s).
   - **Verifique retificações**: pesquise rapidamente por retificações do
     mesmo edital (`"<órgão> <edital> retificação"`), pois cronograma, vagas e
     conteúdo programático podem ter mudado.

2. **Ler o documento completo**:
   - Para PDFs locais pequenos/médios, use `read_file` ou extraia texto via
     script/CLI disponível no ambiente.
   - Para páginas web, use `search_web` ou leitura direta permitida; não tente
     contornar CAPTCHAs ou bloqueios anti-bot (se bloqueado, informe o usuário).

3. **Extrair campos obrigatórios**:
   - Identificação: `titulo`, `banca_examinadora`, `area` (ex.: `"TI"`),
     `status` (`"edital_publicado"` ou `"inscricoes_abertas"`).
   - **Prova:** `data_prova` (`YYYY-MM-DD`), `horario_prova`, `tempo_prova`.
   - **Taxa:** `valor` (numérico, ex.: `120.50`).
   - **Vagas:** `vagas_imediatas`, `vagas_cr`, `vagas_resumo` (ex.: `"20 + CR"`).
   - **Inscrições:** `data_inscricao_inicio`, `data_inscricao_fim`.
   - **Critérios de desempate:** `criterios_desempate` em ordem exata de
     prioridade (preservando idade/Estatuto do Idoso, jurado, notas por bloco).
   - **Links:** `edital_url` e `source_url`.
   - **Resumo:** `edital_resumo` (remuneração, escolaridade, etapas, provas
     objetiva/discursiva/títulos, retificações consideradas).
   - **Conteúdo programático:** array ordenado em `conteudos_programaticos`
     com `tipo: "geral"` (conhecimentos básicos/gerais) e `tipo: "especifico"`
     (conhecimentos específicos do cargo). Preserve numeração e títulos originais
     para que o `conteudoMatcher` do xilas-learning vincule matérias e assuntos
     com precisão.

4. **Validar antes de entregar**:
   - Datas no formato ISO `YYYY-MM-DD`.
   - `valor` como número positivo ou `null`.
   - `conteudos_programaticos` com `ordem` sequencial (0, 1, 2...).
   - Nunca preencher valores ausentes com suposições — use `null` e liste
     campos não encontrados em `scraped_metadata.campos_pendentes`.
