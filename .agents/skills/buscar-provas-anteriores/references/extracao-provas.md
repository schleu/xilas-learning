# Extração e Bundle — Buscar Provas Anteriores

## Fontes prioritárias

- Páginas oficiais das bancas: FGV Conhecimento, Cebraspe, FCC, Cesgranrio,
  Vunesp, IADES, IBFC, Instituto AOCP
- Portais oficiais dos órgãos públicos (transparência / concursos anteriores)
- Repositórios públicos consolidados: PCI Concursos (`pciconcursos.com.br/provas`)

## Queries recomendadas (`search_web`)

- `site:pciconcursos.com.br/provas analista ti gabarito`
- `"gabarito definitivo" prova "analista de tecnologia da informação" pdf`
- `site:conhecimento.fgv.br prova gabarito analista ti`
- `site:cebraspe.org.br caderno de prova gabarito definitivo ti`

## Regras de integridade

1. **Concurso arquivado obrigatório:** toda prova precisa apontar para um
   concurso com `status: "arquivado"`.
2. **`source_url` obrigatório:** guarde sempre a URL da página de onde a prova
   foi encontrada (não apenas o PDF solto, quando houver página de listagem).
3. **Vínculo de questões:** toda questão extraída deve conter `prova_ref` (ou
   `prova_id`) e `numero_questao`.
4. **Anuladas:** registre números anulados em `prova.metadata.questoes_anuladas`
   e não insira em `questoes`.

## Formato JSON de saída (compatível com `import-batch.mjs`)

```json
{
  "concursos": [
    {
      "key": "dataprev-2024",
      "titulo": "Dataprev 2024 — Provas Anteriores",
      "descricao": "Acervo de provas realizadas do concurso Dataprev 2024.",
      "status": "arquivado",
      "area": "TI",
      "banca_examinadora": "FGV",
      "data_prova": "2024-11-17",
      "source_url": "https://www.pciconcursos.com.br/provas/dataprev"
    }
  ],
  "provas": [
    {
      "key": "dataprev-2024-dev",
      "concurso_key": "dataprev-2024",
      "titulo": "Analista de TI — Desenvolvimento de Software",
      "ano": 2024,
      "orgao": "Dataprev",
      "cargo": "Analista de TI — Desenvolvimento de Software",
      "banca_examinadora": "FGV",
      "tipo_caderno": "Tipo 1 — Branca",
      "prova_url": "https://fonte.example/prova.pdf",
      "gabarito_url": "https://fonte.example/gabarito-definitivo.pdf",
      "source_url": "https://fonte.example/pagina-da-prova",
      "metadata": {
        "gabarito_tipo": "definitivo",
        "questoes_anuladas": []
      }
    }
  ],
  "questoes": [
    {
      "materia_nome": "Engenharia de Software",
      "assunto_titulo": "Padrões de Projeto GoF",
      "prova_key": "dataprev-2024-dev",
      "numero_questao": 41,
      "tipo": "multipla_escolha",
      "nivel": "intermediario",
      "enunciado": "Texto integral da questão...",
      "alternativas": {
        "a": "Alternativa A",
        "b": "Alternativa B",
        "c": "Alternativa C",
        "d": "Alternativa D",
        "e": "Alternativa E"
      },
      "gabarito_opcao": "b",
      "explicacao": "Justificativa objetiva baseada no gabarito definitivo."
    },
    {
      "materia_nome": "Segurança da Informação",
      "assunto_titulo": "Criptografia",
      "prova_key": "dataprev-2024-dev",
      "numero_questao": 42,
      "tipo": "certo_errado",
      "nivel": "avancado",
      "enunciado": "Julgue o item: ...",
      "alternativas": null,
      "gabarito_opcao": "c",
      "explicacao": "Item correto pois..."
    }
  ]
}
```
