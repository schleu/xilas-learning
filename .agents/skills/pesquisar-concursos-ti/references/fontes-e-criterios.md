# Fontes, Critérios e Saída — Pesquisar Concursos de TI

## Palavras-chave de cargos de TI

- Analista de TI / Analista de Tecnologia da Informação
- Desenvolvedor / Engenharia de Software / Analista de Sistemas
- Ciência de Dados / Engenharia de Dados / Banco de Dados / BI
- Infraestrutura / Redes / Cloud / DevOps / Suporte
- Segurança da Informação / Cibersegurança / Governança de TI
- Técnico de Informática / Técnico em TI

## Queries recomendadas (`search_web`)

- `concurso TI edital aberto 2027`
- `concurso tecnologia da informacao previsto autorizado comissão banca`
- `site:pciconcursos.com.br informatica analista TI`
- `concursos TI FGV Cebraspe FCC Cesgranrio`

## Regras de classificação de `status`

| Situação | `status` |
| :--- | :--- |
| Anunciado, estudo interno, solicitado, autorizado, comissão formada ou banca definida **sem edital publicado** | `"rumor"` |
| Edital oficial publicado, inscrições ainda não abertas | `"edital_publicado"` |
| Inscrições oficialmente abertas | `"inscricoes_abertas"` |
| Inscrições encerradas, aguardando prova ou resultado | `"em_andamento"` |

## Formato JSON de saída

```json
{
  "consultado_em": "2027-01-02",
  "novos_concursos": [
    {
      "titulo": "Órgão — Cargo(s) de TI",
      "descricao": "Resumo objetivo do concurso e cargos de TI contemplados.",
      "status": "rumor",
      "area": "TI",
      "banca_examinadora": null,
      "vagas_imediatas": null,
      "vagas_cr": null,
      "vagas_resumo": "Previsto ~20 vagas + CR",
      "valor": null,
      "data_prova": null,
      "data_inscricao_inicio": null,
      "data_inscricao_fim": null,
      "edital_url": null,
      "source_url": "https://fonte-confiavel.example/noticia",
      "scraped_metadata": {
        "fase_noticia": "banca definida",
        "remuneracao_estimada": "R$ 12.000",
        "uf": "Nacional"
      }
    }
  ],
  "rumores_atualizados": [
    {
      "concurso_id_existente": "uuid-do-banco",
      "titulo": "Órgão",
      "novo_status": "edital_publicado",
      "edital_url": "https://banca.example/edital.pdf",
      "source_url": "https://banca.example/pagina-concurso"
    }
  ]
}
```
