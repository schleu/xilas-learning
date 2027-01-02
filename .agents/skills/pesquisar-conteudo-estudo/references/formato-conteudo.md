# Formato de Conteúdo — Pesquisar Conteúdo de Estudo

## Tipos permitidos em `referencias[].tipo`

- `"lei"` — leis, decretos, resoluções, normas oficiais
- `"livro"` — bibliografia técnica ou acadêmica
- `"artigo"` — artigos técnicos, papers, RFCs
- `"site"` — documentação oficial, portais educacionais
- `"edital"` — trechos do edital
- `"outro"` — outras fontes verificadas

## Regras de citação (`src/lib/studyCitations.ts`)

- Use marcadores `[1]`, `[2]`, `[3]` logo após a afirmação ou título da seção.
- A numeração é **1-based** e deve corresponder à ordem exata do array
  `referencias`.
- Não coloque parênteses logo após `[1]` (evita colisão com links Markdown).

## Regras de vídeo (`src/features/estudo/studyVideos.ts`)

- `youtube_id`: exatamente 11 caracteres (`^[A-Za-z0-9_-]{11}$`).
- `url`: `https://www.youtube.com/watch?v=<youtube_id>`.
- `canal`: nome real do canal/criador (obrigatório — créditos ao autor).
- `duracao`: formato `"MM:SS"` ou `"HH:MM:SS"`.
- `observacao`: inclua resumo curto do que o vídeo cobre + `"Créditos: <canal>"`.

## Exemplo JSON compatível com `assuntos`

```json
{
  "materia_nome": "Engenharia de Software",
  "assunto": {
    "codigo": "1.1",
    "titulo": "Padrões de Projeto GoF",
    "descricao": "Padrões criacionais, estruturais e comportamentais.",
    "resumo": "### Visão rápida\n- **Criacionais:** Singleton, Factory Method, Abstract Factory, Builder, Prototype.\n- **Estruturais:** Adapter, Bridge, Composite, Decorator, Facade, Flyweight, Proxy.",
    "conteudo_completo": "## Introdução\nOs padrões GoF catalogam soluções reutilizáveis para problemas recorrentes de projeto orientado a objetos [1].\n\n## Classificação\n...",
    "referencias": [
      {
        "titulo": "Design Patterns: Elements of Reusable Object-Oriented Software",
        "tipo": "livro",
        "autor_ou_orgao": "Gamma, Helm, Johnson, Vlissides (GoF)",
        "url": "https://refactoring.guru/design-patterns",
        "observacao": "Referência clássica e guia visual de padrões."
      }
    ],
    "videos": [
      {
        "titulo": "Padrões de Projeto Explicados",
        "canal": "Nome do Canal Real",
        "duracao": "24:15",
        "url": "https://www.youtube.com/watch?v=XXXXXXXXXXX",
        "youtube_id": "XXXXXXXXXXX",
        "observacao": "Créditos: Nome do Canal Real. Aborda exemplos em código dos principais padrões GoF."
      }
    ],
    "ordem": 0
  }
}
```
