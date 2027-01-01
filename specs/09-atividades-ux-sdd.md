# 09 — UX das Atividades (SDD)

Contrato da **Fase 8C**. Cobre **#10** (embaralhar/quantidade/nível misto), **#11** (atalhos de teclado), **#12** (encerrar/aviso ao sair), **#14** (tela de encerramento), **#15** (Modo Foco) e **#16** (retry no salvamento). A implementação depende do hook `useActivitySession` da [spec 11](11-refatoracao-testes-e2e-sdd.md) §2.

---

## 1. Configuração da sessão (#10)

### 1.1 `ActivitySetupCard`
Novos campos, comuns a Flashcards, Flipcards, Quiz e Quiz Escrito:
| Campo | Tipo | Padrão |
| :--- | :--- | :--- |
| Níveis | multi-seleção (checkbox chips) | nível atual |
| Assuntos | multi-seleção opcional (vazio = todos) | todos |
| Quantidade | 5 / 10 / 20 / 30 / Todos | 10 |
| Ordem | Aleatória / Ordem de cadastro | Aleatória |
| Priorizar | Nenhum / Itens nunca vistos / Itens mais errados | Nenhum |

- A contagem disponível (spec 06 §3.2) passa a considerar níveis e assuntos selecionados.
- A última configuração por atividade fica em `localStorage` (`xilas_setup_<tipo>`).
- Query string `?materia=&assunto=&niveis=` pré-preenche o setup (usado por "Praticar este assunto" no StudyWorkspace e por "Voltar ao assunto").

### 1.2 Embaralhamento
- `src/lib/shuffle.ts` com **Fisher–Yates** (`shuffle<T>(arr, rng = Math.random)`), que substitui o `sort(() => Math.random() - 0.5)` do Simulado.
- Alternativas do Quiz podem ser embaralhadas (opção "Embaralhar alternativas", padrão desligado), remapeando o gabarito para exibição e gravando a letra **original** em `resposta_usuario`.

### 1.3 Pontuação com nível misto
- Cada resposta é pontuada pelo multiplicador do **nível do item** (não da sessão). `activity_sessions.nivel` recebe o nível predominante e `config.niveis` a lista completa.

### Critérios de aceite
- **CA-ACT-01:** `shuffle` é uniforme (teste estatístico simples com seed) e não altera o array de entrada.
- **CA-ACT-02:** a quantidade escolhida limita os itens da sessão.
- **CA-ACT-03:** a pontuação com nível misto soma os multiplicadores por item (teste em `scoring.ts`).

---

## 2. Atalhos de teclado (#11)

Hook `useActivityHotkeys(map, { enabled })` em `src/features/atividades/shared/`. Ignora eventos vindos de `input`/`textarea`/`contenteditable`.

| Atividade | Teclas |
| :--- | :--- |
| Quiz / Simulado | `A`–`E` ou `1`–`5` selecionam a alternativa · `Enter` confirma/avança · `←`/`→` navegam (Simulado) |
| Flashcards | `Espaço` revela · `1` = Revisar · `2` = Dominei |
| Flipcards | `Espaço` vira · `→` próximo |
| Quiz Escrito | `Ctrl+Enter` envia |
| Todas | `Esc` abre o diálogo "Encerrar sessão?" · `?` mostra a ajuda de atalhos |

- Dica visual discreta com as teclas nos botões (`<kbd>`), escondida em telas de toque (`@media (hover: none)`).

**CA-KEY-01:** todas as ações principais de cada atividade são executáveis só pelo teclado (coberto no E2E).

---

## 3. Encerrar e aviso ao sair (#12)

- Botão **"Encerrar"** fixo no cabeçalho da atividade em andamento → `ConfirmDialog` (spec 10 §3): "Encerrar agora? Suas respostas até aqui serão salvas."
- Confirmar salva a sessão com `encerramento_motivo = 'abandonado'`, `itens_respondidos` real, e abre a tela de encerramento.
- **Navegação interna** durante a sessão: `useBlocker` do React Router abre o mesmo diálogo.
- **Fechar/recarregar a aba:** `beforeunload` com prompt nativo. Se mesmo assim sair, grava um rascunho em `localStorage` (`xilas_pending_session`) para o fluxo de retry (§6).
- **Simulado:** mantém a regra atual de encerramento por saída da janela (`saida_janela`, [`specs/03-features-and-rules.md`](03-features-and-rules.md)), mas passa a contar também com o botão **"Encerrar"** (`abandonado`) e o salvamento resiliente (§6).

### Critérios de aceite
- **CA-EXIT-01:** sessão encerrada manualmente aparece no histórico como "Abandonada" e pontua as respostas dadas.
- **CA-EXIT-02:** clicar num link do menu no meio do Quiz pede confirmação.

---

## 4. Tela de encerramento (#14)

`ActivitySummaryScreen` passa a ter:
- **Resumo:** acertos/total, %, pontos, duração e comparação com a última sessão equivalente ("+12% vs. anterior").
- **Acordeão de revisão** (spec 03:57): cada item com sua resposta, gabarito, explicação/feedback da IA em Markdown (`StudyMarkdown`) e selo acerto/erro. Filtro "Só erros" ligado por padrão quando houver erros.
- **Ações:**
  - **Refazer só os erros** (quando erros > 0): nova sessão com os itens errados, `origem='refazer_erros'`;
  - **Praticar novamente** (mesma configuração);
  - **Voltar ao assunto** (se `assunto_id`) → `/estudo/:slug/estudar?assunto=`;
  - Ver no Caderno de erros; Ranking; Voltar às Atividades.
- Mensagem sobre revisão espaçada: "N itens voltam para revisão amanhã".

**CA-SUM-01:** "Refazer só os erros" inicia uma sessão com exatamente os itens errados.

---

## 5. Modo Foco (#15)

- `FocusModeContext` em `AppShell`. Quando ativo, esconde a sidebar e o header mobile, centraliza o conteúdo (`max-w-3xl`) e deixa só uma barra mínima (título da atividade, progresso, timer, Encerrar).
- **Ativado automaticamente** quando a sessão entra em `running` em Quiz, Quiz Escrito e Simulado. Opcional (toggle) em Flashcards e Flipcards.
- Preferência "Ativar Modo Foco automaticamente" no Perfil (`profiles.focus_mode_auto boolean default true`).
- Sai do modo ao ir para `summary` ou ao encerrar.

**CA-FOCUS-01:** durante um Simulado a navegação lateral não aparece e volta na tela de resultado.

---

## 6. Salvamento resiliente (#16)

- `saveSession` tenta até **3 vezes** com backoff (1 s, 2 s, 4 s) usando `useMutation({ retry: 3 })`.
- Se falhar: a sessão completa (sessão + respostas) vai para `localStorage` `xilas_pending_sessions[]`, e um banner na tela de encerramento avisa "Não foi possível salvar. Tentaremos novamente." com o botão **"Tentar agora"**.
- `PendingSessionsSync` (montado no `AppShell`) reenvia as pendentes ao iniciar o app e no evento `online`.
- **Idempotência:** o `id` da sessão é gerado no cliente (`crypto.randomUUID()`) e o insert usa `upsert` em `id`, evitando duplicar em retries.

### Critérios de aceite
- **CA-SAVE-01:** simulando a rede offline (E2E), a sessão é salva automaticamente quando volta online.
- **CA-SAVE-02:** retries não geram sessões duplicadas.
