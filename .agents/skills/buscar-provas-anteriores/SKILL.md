---
name: buscar-provas-anteriores
description: >-
  Procura na internet provas anteriores de concursos públicos já finalizados
  (especialmente na área de TI) junto com seus gabaritos definitivos, captura
  a URL de origem obrigatória e extrai questões classificadas (múltipla escolha
  de 4 ou 5 alternativas, certo/errado ou escrita). Use quando o usuário pedir
  para encontrar provas antigas, baixar cadernos/gabaritos ou alimentar o banco
  de questões do xilas-learning.
---

# Buscar Provas Anteriores

Localiza provas já aplicadas e seus gabaritos definitivos, garantindo
rastreabilidade da fonte e vínculo obrigatório a um concurso em modo
`arquivado` no **xilas-learning**.

Consulte [extracao-provas.md](./references/extracao-provas.md) para repositórios
confiáveis, regras de conferência de gabarito e formato do pacote JSON.

## Fluxo

1. **Definir filtros de busca**:
   - Órgão, banca examinadora (FGV, Cebraspe, FCC, Cesgranrio, Vunesp),
     cargo de TI (Analista de TI, Desenvolvedor, Dados, Infra, Segurança) e ano.
   - Consulte antes a tabela `public.provas` (`opziientcogefbivmdob`) para
     evitar recoletar provas já cadastradas.

2. **Pesquisar na internet** (`search_web`):
   - Busque pares **caderno de prova + gabarito definitivo** em fontes
     confiáveis (site oficial da banca, portal do órgão, PCI Concursos).
   - Se a página exigir CAPTCHA ou bloqueio anti-bot, pare e reporte ao usuário
     (nunca tente contornar).

3. **Registrar metadados obrigatórios**:
   - `source_url` (**obrigatório**): URL exata da página onde a prova foi
     encontrada.
   - `prova_url`: link direto do caderno de prova (PDF/página).
   - `gabarito_url`: link direto do gabarito definitivo.
   - `ano`, `orgao`, `cargo`, `banca_examinadora`, `tipo_caderno`.
   - `concurso` correspondente marcado com **`status: "arquivado"`** (mesmo que
     seja criado exclusivamente para ancorar a prova).

4. **Extrair e conferir questões** (quando o caderno e o gabarito estiverem
   disponíveis):
   - Cruze cada item com o **gabarito definitivo** (não use gabarito
     preliminar sem avisar).
   - **Descarte ou sinalize questões anuladas** (`anulada`); nunca grave
     questão anulada como gabarito válido.
   - Classifique o tipo corretamente:
     - `multipla_escolha`: 4 alternativas (`a`–`d`) ou 5 alternativas (`a`–`e`).
     - `certo_errado`: padrão Cebraspe (`gabarito_opcao` `"c"` ou `"e"`).
     - `escrita`: prova discursiva com `resposta_esperada`.
   - Preserve `numero_questao`, associe `materia_nome` / `assunto_titulo`,
     defina `nivel` e redija `explicacao` objetiva.

5. **Validar e encaminhar**:
   - Garanta que `source_url` esteja preenchido e que o concurso esteja em
     `status: "arquivado"`.
   - Entregue o bundle JSON pronto para `cadastrar-plataforma-xilas`.
