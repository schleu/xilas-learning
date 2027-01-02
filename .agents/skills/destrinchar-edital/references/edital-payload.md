# Contrato de Payload — Destrinchar Edital

## Mapeamento para `concursos` + `conteudos_programaticos`

```json
{
  "concurso": {
    "titulo": "Órgão — Edital 001/2027 (Analista de TI)",
    "descricao": "Resumo conciso do certame, lotação e cargo alvo.",
    "status": "edital_publicado",
    "area": "TI",
    "banca_examinadora": "FGV",
    "valor": 120.0,
    "vagas_imediatas": 20,
    "vagas_cr": 40,
    "vagas_resumo": "20 + 40 CR",
    "data_prova": "2027-05-18",
    "horario_prova": "13h00 às 17h30 (horário de Brasília)",
    "tempo_prova": "4h30",
    "data_inscricao_inicio": "2027-02-01",
    "data_inscricao_fim": "2027-03-05",
    "edital_url": "https://banca.example/edital.pdf",
    "source_url": "https://banca.example/concurso",
    "edital_resumo": "Remuneração inicial: R$ 15.000,00. Etapas: objetiva (60q) + discursiva. Retificação 1 aplicada em ...",
    "criterios_desempate": "1) Idade igual ou superior a 60 anos...\n2) Maior nota em Conhecimentos Específicos...\n3) Maior nota em Língua Portuguesa...",
    "scraped_metadata": {
      "cargo_alvo": "Analista de TI — Desenvolvimento",
      "retificacoes": [],
      "campos_pendentes": []
    }
  },
  "conteudos_programaticos": [
    {
      "tipo": "geral",
      "titulo": "Língua Portuguesa",
      "descricao": "1. Compreensão e interpretação de textos. 2. Tipologia textual...",
      "ordem": 0
    },
    {
      "tipo": "especifico",
      "titulo": "Engenharia de Software",
      "descricao": "1. Arquitetura de software. 2. Métodos ágeis (Scrum, Kanban)...",
      "ordem": 1
    }
  ]
}
```

## Checklist de conferência

- [ ] Conferiu se há retificações publicadas após o edital de abertura?
- [ ] `data_prova` está no formato `YYYY-MM-DD`?
- [ ] `valor` reflete a taxa correta para o nível/cargo de TI alvo?
- [ ] `vagas_imediatas` e `vagas_cr` consideram ampla + cotas (total do cargo alvo) sem dupla contagem?
- [ ] `criterios_desempate` mantém a ordem numérica oficial do edital?
- [ ] `conteudos_programaticos` separa corretamente `geral` e `especifico`?
