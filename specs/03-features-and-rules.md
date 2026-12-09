# 03 — Regras de Negócio, Funcionalidades e Gamificação

## 1. Módulo de Concursos

### 1.1 Adicionar Concurso via Link ou Arquivo `.pdf` (Scraping IA)
- O usuário pode informar uma URL pública (página ou link `.pdf`), **enviar um arquivo `.pdf` local** ou colar texto manualmente.
- **Verificação prévia de duplicidade:** antes de invocar a Edge Function `scrape-concurso`, o sistema verifica se a URL normalizada (contra `source_url`/`edital_url`) ou o hash do PDF/texto (contra `scraped_metadata`) já está cadastrado para o usuário. Em caso positivo, interrompe o scraping e exibe aviso com atalho direto para o concurso já existente.
- O front-end chama a Edge Function `scrape-concurso`.
- Os dados extraídos são pré-preenchidos no formulário do concurso para **revisão e confirmação** antes de salvar.

### 1.2 CRUD de Concursos
Operações completas de **Criar, Visualizar, Editar e Excluir** contendo obrigatoriamente os campos:
- **Título / Nome do Concurso**
- **Descrição**
- **Valor** (taxa de inscrição em R$)
- **Data (Prova)** e **Horário da Prova** (extraídos inclusive de datas por extenso após termos como *"será realizada"*)
- **Tempo para realização da prova** (duração)
- **Data (Inscrição)** (início e prazo final)
- **Inscrição feita?** (switch/checkbox booleano com destaque visual na listagem)
- **Edital** (URL do edital + notas/resumo)
- **Critérios de Desempate**
- **Banca examinadora** (ex.: Cebraspe, FGV, FCC, Vunesp)
- **Conteúdos programáticos**, obrigatoriamente separados em duas abas/grupos:
  - **Geral** (lista editável de itens com título, descrição opcional e status de concluído)
  - **Específico** (lista editável de itens com título, descrição opcional e status de concluído)

### 1.3 Integração Concurso → Estudo
- O usuário pode converter itens de **Conteúdos programáticos** diretamente em **Matérias** e **Assuntos** no módulo de Estudo com 1 clique.

---

## 2. Módulo de Estudo

Hierarquia simples e direta:
- **Matéria** (`nome`, `descrição`, `cor`, vínculo opcional com `concurso`)
  - **Assunto** (`título`, `descrição`, `ordem`)
- CRUD completo para Matérias e Assuntos.
- **Adicionar assunto através de lista de texto:** o usuário pode colar uma lista numerada (ex.: `LÍNGUA PORTUGUESA: 1 Compreensão... 2 Reconhecimento... 4.1 Emprego... 5.1 Emprego das classes de palavras...`, inclusive com quebras de linha copiadas de PDFs) para importar múltiplos assuntos (e opcionalmente criar matérias automaticamente) em lote.
  - **Regra de normalização:** os números de tópicos e subtópicos (`1`, `2`, `4.1`, `5.1`, `1.`, `2.1)`, `2.2 -`, etc.) são usados **apenas como separadores** e **devem ser desprezados** no `título` e na `descrição` salvos; números internos ao texto (ex.: `Lei 8.112 de 1990`) são preservados e quebras de linha no meio de frases são reagrupadas antes da divisão.
- **Adicionar PDF de questões (Modal):** o usuário envia um `.pdf` em um modal para o pipeline híbrido (heurística + IA em `extract-pdf-questions`) retirar as questões e identificar automaticamente **matéria**, **assunto**, tipo e nível (criando matéria/assunto sugeridos sob demanda quando não cadastrados).
- **Gerar atividades utilizando IA (Modal de Configuração):** a configuração de nível e quantidade fica em um modal acionado por ícone; a IA não deve gerar perguntas iguais às já existentes na matéria (questões similares sob outro ângulo são permitidas).
- **Card do Assunto e Tabelas:** cada card de Assunto exibe Título, Descrição e uma tabela compacta com colunas `Jogar` (ícone + tooltip), `Atividade`, `Nível`, `Quantidade` e `Gerar novo` (ícone + tooltip). As abas `Flashcards`, `Flipcards` e `Questões` exibem tabela com `Assunto`, `Nível`, `Editar` (ícone) e `Excluir` (ícone).

---

## 3. Regras Comuns a Todas as Atividades

Toda atividade (`Flashcards`, `Flipcards`, `Quiz`, `Quiz Escrito` e `Simulado`) **DEVE**:
1. **Respeitar as atividades habilitadas no Perfil** (`profiles.enabled_activities`), ocultando do Hub e dos atalhos as atividades que o usuário optou por não jogar.
2. **Exigir seleção da Matéria** antes de iniciar — utilizando **select com caixa de pesquisa** e **desativando matérias sem questões/itens** para a atividade escolhida.
3. **Exigir seleção do Nível** (`Iniciante`, `Intermediário`, `Avançado`, `Especialista`) antes de iniciar — **desativando níveis sem questões/itens** para a matéria selecionada.
4. **Finalizar em uma Tela de Encerramento padronizada**, apresentando:
   - **Quantidade de acertos** (ex.: `8 de 10 acertos` + percentual de aproveitamento)
   - **Pontuação total obtida** na sessão (com breakdown do modo de pontuação e multiplicador de nível)
   - Motivo do encerramento (ex.: Concluído, Tempo esgotado, Saída da janela no Simulado)
   - Revisão dos itens respondidos (gabarito/feedback)
   - Ações: *Praticar novamente*, *Ver Ranking/Performance*, *Voltar às Atividades*.

---

## 4. Sistema de Gamificação e Pontuação

### 4.1 Níveis e Multiplicadores
Quanto maior o nível, maior a pontuação por acerto:

| Nível | Código | Multiplicador | Pontuação Base Fixa (`sem_tempo`) |
| :--- | :--- | :---: | :---: |
| Iniciante | `iniciante` | `1.0x` | `100 pts` |
| Intermediário | `intermediario` | `1.5x` | `150 pts` |
| Avançado | `avancado` | `2.0x` | `200 pts` |
| Especialista | `especialista` | `3.0x` | `300 pts` |

> `BASE_POINTS = 100`.

### 4.2 Fórmulas de Pontuação por Item

Seja $P_{\max} = \text{round}(\text{BASE\_POINTS} \times \text{multiplicador\_nivel})$:

1. **Versão sem tempo (`sem_tempo`):**
   - Acerto: valor fixo igual a $P_{\max}$.
   - Erro: `0 pts`.
   - No **Quiz Escrito** com veredito `parcial` ($40\% \le \text{score} < 70\%$): concede `round(P_max * (score / 100) * 0.5)` pontos, mas **não** soma como acerto integral no contador de acertos (ou exibe acertos + parciais separadamente na revisão).

2. **Versão com tempo (`com_tempo`):**
   - O valor cai linearmente de acordo com o tempo gasto na questão, até atingir o piso mínimo de `30%` de $P_{\max}$ para não zerar um acerto legítimo.
   - Seja $T_{\text{ref}}$ o tempo de referência por questão (padrão: `30s` para Quiz/Flipcard/Flashcard; `90s` para Quiz Escrito) e $t$ o tempo gasto pelo usuário em segundos:
   $$
   \text{fator\_tempo} = \max\left(0.30,\; 1 - 0.70 \times \min\left(1,\; \frac{t}{T_{\text{ref}}}\right)\right)
   $$
   $$
   P_{\text{item}} = \text{round}(P_{\max} \times \text{fator\_tempo})
   $$
   - Se o usuário errar a questão: `0 pts`.

### 4.3 Ranking de Performance
A área de Gamificação oferece duas abas integradas:
1. **Ranking Global:** classificação entre usuários (filtros: *Geral*, *Mês*, *Semana*), mostrando posição, apelido, pontos totais, sessões concluídas e taxa média de acerto. Destaque fixo para a posição do usuário atual. Respeita a preferência `show_in_global_ranking` do perfil.
2. **Evolução Pessoal:** gráficos e indicadores do próprio estudante — pontuação acumulada, taxa de acerto por matéria, desempenho por nível e histórico de atividades.

---

## 5. Especificação de Cada Atividade

### 5.1 Flashcards
- **Estrutura do cartão:** exibe o **Assunto** (título) e uma lista de **Tópicos com poucas palavras** (3 a 6 tópicos curtos; validação de interface orienta até ~8 palavras por tópico para manter revisão objetiva).
- **Fluxo:** o usuário visualiza cada flashcard e marca se dominou/acertou (`Lembrei / Acertei`) ou precisa revisar (`Revisar / Errei`).
- **Pontuação:** suporta modo **com tempo** ou **sem tempo** (escolhido na tela de configuração inicial).
- **Encerramento:** exibe quantidade de acertos (cartões dominados), pontuação e opção de revisar apenas os marcados para revisão.

### 5.2 Flipcards
- **Estrutura do cartão:**
  - **Frente:** Pergunta
  - **Verso:** Resposta (com animação 3D de giro)
- **Giro Automático e Aba de Configuração:**
  - Possui uma **aba de configuração** acessível antes de iniciar (e consultável durante a sessão) onde o usuário:
    - **Habilita ou desabilita** o giro automático (`autoFlip: boolean`)
    - **Determina o tempo do giro** em segundos (`flipSeconds`, ex.: `3s` a `60s`, padrão `8s`).
  - Quando habilitado, uma barra/contador regressivo mostra o tempo restante até o cartão virar automaticamente para a resposta. O usuário também pode virar manualmente a qualquer momento.
- **Registro de acerto:** após visualizar a resposta, o usuário informa se acertou (`Acertei` / `Errei`) para avançar ao próximo cartão.
- **Pontuação:** suporta modo **com tempo** ou **sem tempo**.
- **Encerramento:** apresenta quantidade de acertos e pontuação obtida.

### 5.3 Quiz
- **Estrutura:** 1 pergunta por tela com **exatamente 5 opções (`a`, `b`, `c`, `d`, `e`)**.
- **Modos de pontuação:** o usuário escolhe antes de começar entre **Versão com tempo** (valor cai conforme o tempo) ou **Versão sem tempo** (valor fixo por questão).
- **Feedback:** após selecionar e confirmar a alternativa, exibe se acertou/errou, a explicação (se houver) e os pontos ganhos na questão.
- **Encerramento:** apresenta quantidade de acertos, total de questões e pontuação total.

### 5.4 Quiz Escrito
- **Estrutura:** 1 pergunta por tela com campo de texto aberto para o **usuário escrever a resposta**.
- **Correção:** ao enviar, chama a Edge Function `evaluate-written-answer` (camada agnóstica de IA), exibindo o veredito, percentual de aderência, resposta esperada e feedback detalhado.
- **Modos de pontuação:** suporta **Versão com tempo** (cronômetro pausa durante a chamada de IA) ou **Versão sem tempo**.
- **Encerramento:** apresenta quantidade de acertos, pontuação e revisão das respostas escritas com o feedback da IA.

### 5.5 Simulado
- **Estrutura:** conjunto de questões de **Quiz** (5 opções `a`–`e`) de **uma ou múltiplas matérias** selecionadas (ou das matérias e assuntos de um **Concurso** selecionado).
- **Tela de Configurações obrigatória antes de iniciar:**
  - **Concurso (opcional):** ao selecionar um concurso, carrega e pré-seleciona automaticamente as matérias e assuntos vinculados a esse concurso.
  - **Conjunto de Matérias (multi-seleção obrigatória)** e **Nível**
  - **Quantidade de perguntas** (ex.: 5, 10, 20, 30 ou customizado até o limite disponível)
  - **Tempo fixo total** (em minutos, ex.: 10, 20, 30, 60 min)
- **Regra Crítica — Saída da Janela (Anti-colagem / Foco):**
  - Antes de começar, o usuário visualiza um aviso claro: *"Se você sair desta aba ou janela, o simulado será encerrado automaticamente e o resultado atual será exibido."*
  - Durante o simulado ativo, o app monitora os eventos do navegador:
    - `document.addEventListener('visibilitychange', ...)` (`document.hidden === true`)
    - `window.addEventListener('blur', ...)`
  - Ao detectar saída da janela/aba:
    1. O temporizador para imediatamente.
    2. A sessão é persistida no Supabase com `encerramento_motivo = 'saida_janela'`, contabilizando apenas as questões já respondidas/marcadas até aquele instante.
    3. O usuário é redirecionado imediatamente para a **Tela de Encerramento**, exibindo o aviso de encerramento por saída da janela, a **quantidade de acertos** e a pontuação obtida.
- **Regra de Tempo Esgotado:**
  - Se o relógio fixo chegar a `00:00`, o simulado encerra automaticamente com `encerramento_motivo = 'tempo_esgotado'` e exibe a Tela de Encerramento.
- **Pontuação do Simulado:**
  - **Obrigatoriamente Pontuação sem tempo (`sem_tempo`)**: valor fixo por questão correta conforme o nível selecionado (o tempo fixo do simulado controla apenas o limite de entrega, sem reduzir pontos por questão).

---

## 6. Critérios de Aceite (Resumo Verificável)

- **CA-01 (Scraping):** Dado um link válido de concurso, `scrape-concurso` retorna rascunho estruturado contendo campos do concurso e listas `geral` e `especifico`, permitindo edição e salvamento no Supabase.
- **CA-02 (Concurso CRUD):** Usuário cria, edita, marca `inscricao_feita` e exclui concurso; dados de outro usuário nunca são visíveis (RLS).
- **CA-03 (Atividades Obrigatórias):** Nenhuma atividade inicia sem `materia_id` e `nivel`; todas terminam exibindo quantidade de acertos na Tela de Encerramento.
- **CA-04 (Pontuação):** Nível maior gera mais pontos; modo `com_tempo` reduz pontuação conforme tempo gasto respeitando piso de 30%; modo `sem_tempo` atribui valor fixo por acerto.
- **CA-05 (Flipcards):** Giro automático pode ser ligado/desligado e respeita exatamente o tempo configurado na aba de configuração.
- **CA-06 (Simulado):** Sair da aba/janela durante o simulado encerra imediatamente a prova, salva o resultado com `saida_janela`, exibe acertos e calcula pontuação no modo `sem_tempo`.
