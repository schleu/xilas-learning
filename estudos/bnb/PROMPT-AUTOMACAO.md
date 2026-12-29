# Automação de Estudos BNB — Fases e Prompt (Projeto Remoto)

Este arquivo reúne os agendamentos progressivos e o prompt pronto para configurar a **Cloud Automation** no Projeto Remoto vinculado ao repositório `schleu/xilas-learning` (Antigravity Web/Mobile).

## Fases de Evolução (Fuso: `America/Fortaleza`)

| Fase | Nome | Frequência | Expressão Cron | Meta de Sessões | Rotação de Matérias |
| :---: | :--- | :--- | :--- | :---: | :--- |
| **1** | Adaptação | 3x/semana (Seg, Qua e Sex às 07:00) | `CRON_TZ=America/Fortaleza 0 7 * * 1,3,5` | 9 sessões (3 semanas) | Seg: CB · Qua: alterna PT / MAT · Sex: CB |
| **2** | Consolidação | 5x/semana (Seg a Sex às 07:00) | `CRON_TZ=America/Fortaleza 0 7 * * 1-5` | 15 sessões (3 semanas) | CB → PT → CB → MAT → CB |
| **3** | Ritmo de Prova | 6x/semana (Seg a Sáb às 07:00) | `CRON_TZ=America/Fortaleza 0 7 * * 1-6` | 9 sessões + revisão | CB → PT → CB → MAT → CB → revisão/pendente |

> **Como subir de fase:** quando `sessoes_na_fase_atual` atingir `meta_sessoes`, a própria automação exibe um aviso ao final do guia do dia com o cron da próxima fase. Basta atualizar o agendamento da automação na nuvem e ajustar `fase_atual` (e zerar `sessoes_na_fase_atual`) em `estudos/bnb/progresso.json`.

---

## Prompt Pronto para a Cloud Automation

Copie e cole o texto abaixo ao criar a automação no Projeto Remoto de `schleu/xilas-learning`:

```text
Execute a sessão diária de estudos para o concurso Banco do Nordeste (BNB — Analista Bancário I, Nível Médio) usando o repositório `schleu/xilas-learning` como base de conhecimento:

1. Leia `estudos/bnb/progresso.json` e `estudos/bnb/edital-e-progresso.md`.
2. Identifique a fase atual (`fase_atual`) e selecione a matéria agendada em `fases[fase_atual - 1].rotacao_materias[indice_rotacao]`.
   - Escolha o primeiro bloco com `"status": "pendente"` dessa matéria.
   - Se a matéria agendada não tiver mais blocos pendentes (ou se a entrada da rotação for `"revisao_ou_pendente"`), escolha o próximo bloco pendente de outra matéria; se todos os 33 blocos já estiverem concluídos, selecione o bloco concluído mais antigo (pelo campo `estudado_em` ou última revisão) para revisão estruturada.
3. Monte um guia de estudo completo, claro e focado em alta retenção para uma sessão de 45–60 minutos contendo:
   - **Cabeçalho:** Sessão nº (próximo número sequencial), Fase atual, Matéria, ID e título do bloco, Itens exatos do edital e Tempo sugerido (45–60 min).
   - **Mini-revisão relâmpago (3–5 linhas):** pontos-chave do bloco anterior da mesma matéria, se já houver algum concluído.
   - **Resumo esquematizado:** teoria objetiva em tópicos, tabelas comparativas, exemplos práticos aplicados ao contexto bancário e referências legais/normativas quando aplicável (sem inventar leis ou números).
   - **Pontos mais cobrados e pegadinhas clássicas de banca:** foco no estilo de concursos bancários (especialmente Cesgranrio).
   - **Síntese de bolso (5 linhas):** revisão rápida para memorização.
   - **3 perguntas rápidas de autoavaliação** (múltipla escolha ou V/F) com **gabarito comentado ao final**.
4. Salve o guia em `estudos/bnb/guias/YYYY-MM-DD-<id-bloco>-<slug>.md` (usando a data local atual no fuso `America/Fortaleza`).
5. Atualize:
   - `estudos/bnb/progresso.json`: marque o bloco como `"concluido"` (ou adicione a data atual em `revisoes` se for revisão), preencha `estudado_em` e `guia_path`, adicione o registro em `historico`, incremente `sessoes_totais` e `sessoes_na_fase_atual`, atualize `bloco_atual_index` da matéria e avance `indice_rotacao` (módulo o tamanho de `rotacao_materias` da fase atual).
   - `estudos/bnb/edital-e-progresso.md`: marque `[x]` no bloco estudado, atualize data/link do guia, atualize os contadores de progresso geral e da matéria, a data de última atualização e adicione uma nova linha na tabela `## Histórico de Guias Gerados`.
6. Publique as alterações no GitHub: crie uma nova branch `estudos/YYYY-MM-DD-<id-bloco>` a partir de `main`, faça commit dos arquivos alterados e abra um Pull Request para `main` (ou faça push direto na `main` caso as permissões do projeto remoto permitam e exijam atualização direta).
7. Verifique a evolução de fase: se `sessoes_na_fase_atual >= meta_sessoes` da fase atual (e houver próxima fase), inclua ao final da resposta um bloco em destaque **Aviso de Evolução de Fase** informando o nome e a expressão cron da próxima fase para o usuário decidir quando acelerar.
8. Na resposta final desta conversa, exiba o **guia de estudo completo** (para leitura direta pelo celular ou web sem precisar abrir arquivos) seguido do link para o Pull Request ou commit gerado.
```
