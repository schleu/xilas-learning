---
name: pesquisar-conteudo-estudo
description: >-
  Pesquisa e produz material didático completo para uma matéria ou assunto de
  concurso público: resumo, conteúdo completo em Markdown com citações
  numeradas, referências verificadas e videoaulas reais do YouTube com créditos
  ao canal/autor. Use quando o usuário pedir para estudar, pesquisar ou
  preparar conteúdo de uma matéria/assunto (incluindo fila preparar_ia).
---

# Pesquisar Conteúdo de Estudo

Gera material completo e compatível com `assuntos` no **xilas-learning**
(`resumo`, `conteudo_completo`, `referencias`, `videos`), pronto para
`cadastrar-plataforma-xilas`.

Consulte [formato-conteudo.md](./references/formato-conteudo.md) para os
contratos JSON, tipos de referência e regras de citação/vídeo.

## Fluxo

1. **Definir escopo**:
   - Identifique `materia`, `assunto` (e `codigo`, se vier do edital) e, se
     aplicável, banca examinadora ou itens com
     `conteudos_programaticos.preparar_ia = true`.

2. **Pesquisar fontes confiáveis** (`search_web`):
   - Priorize documentação oficial, normas/leis (Planalto, ABNT, RFCs, OWASP,
     NIST), livros clássicos de TI/concursos e artigos técnicos reconhecidos.
   - **Nunca invente URLs, números de leis ou artigos.** Toda referência deve
     ser real e verificável.

3. **Pesquisar videoaulas no YouTube** (`search_web`):
   - Busque aulas em português (ou legendadas quando referência oficial)
     adequadas ao assunto.
   - Confirme o **ID real de 11 caracteres** do YouTube (`youtube_id`) e a URL
     (`https://www.youtube.com/watch?v=...`).
   - **Créditos obrigatórios ao dono do vídeo:** preencha `canal` com o nome
     oficial do canal/criador e reforce em `observacao` (ex.: `"Créditos:
     Canal X — aula sobre..."`).

4. **Redigir o material**:
   - **`resumo`**: síntese objetiva em Markdown com tópicos-chave, quadros
     comparativos, mnemônicos e pegadinhas clássicas de banca.
   - **`conteudo_completo`**: texto didático aprofundado em Markdown com
     títulos hierárquicos, exemplos práticos/código e **citações numéricas
     explícitas `[1]`, `[2]`** alinhadas exatamente ao índice 1-based de
     `referencias` (compatível com `src/lib/studyCitations.ts`).

5. **Atividades complementares (quando solicitado)**:
   - Gere `flashcards` (assunto + tópicos curtos), `flipcards` (pergunta e
     resposta) e/ou `questoes` (`multipla_escolha`, `certo_errado` ou `escrita`)
     com `nivel` e `explicacao`.

6. **Validar antes de entregar**:
   - Toda citação `[N]` em `conteudo_completo` existe em `referencias[N-1]`.
   - Todo item em `videos` tem `youtube_id` válido (11 caracteres
     `[A-Za-z0-9_-]{11}`), `canal` preenchido e URL válida.
   - Todas as URLs de `referencias` começam com `https://` ou `http://`.
