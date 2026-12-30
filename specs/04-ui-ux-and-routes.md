# 04 — Interface, Rotas e Experiência do Usuário (UI/UX)

## 1. Diretrizes de Design (Tailwind + shadcn/ui + Lucide)

- **Identidade:** título oficial **"Xilas Learning"** acompanhado de **logomarca SVG própria** (`XilasLogo`), visual limpo, moderno, foco em legibilidade para longas sessões de estudo, suporte a **Light / Dark mode**.
- **Navegação:** `AppShell` com Sidebar desktop de **altura fixa (`h-screen sticky top-0`)** e **modo recolhido (fechado)** exibindo apenas ícones centralizados com **tooltip** (estado persistido em `localStorage`), além de Drawer/Menu no mobile.
- **Feedback claro:** estados explícitos de *loading* (skeletons/spinners), *empty state* com CTA direto, *toasts* de confirmação/erro e diálogos de confirmação para ações destrutivas.
- **Modo Foco:** durante execução de **Quiz**, **Quiz Escrito** e especialmente **Simulado**, a sidebar é recolhida/oculta para minimizar distrações.

## 2. Mapa de Rotas

| Rota | Tela | Autenticação | Descrição |
| :--- | :--- | :---: | :--- |
| `/login` | Login / Cadastro | Pública | Supabase Auth (E-mail/Senha + Google opcional) |
| `/` | Dashboard | Privada | Próximas provas, prazos de inscrição, atalho de estudo e resumo de performance |
| `/concursos` | Lista de Concursos | Privada | Cards/tabela com filtro de inscrição feita, banca, datas e botão "Adicionar via Link (IA)" ou manual |
| `/concursos/novo` | Novo Concurso | Privada | Aba 1: Importar via Link (scraping IA); Aba 2: Formulário completo (revisão/manual) |
| `/concursos/:id` | Detalhe e Edição do Concurso | Privada | CRUD completo + abas de Conteúdo Programático (**Geral** e **Específico**) + conversão para Matérias |
| `/estudo` | Matérias | Privada | Card de altura fixa com abas **Nova Matéria** (quebra fluida para Concurso/Cor) e **Importar**; Cards de matéria clicáveis (sem botão interno) com título, descrição, qtd de assuntos e qtd total de atividades |
| `/estudo/:materiaId` | Assuntos da Matéria | Privada | Cards de assunto com tabela (`Jogar`, `Atividade`, `Nível`, `Quantidade`, `Gerar novo`), modais para **Importar PDF de Questões** e **Configuração IA**, e abas `Flashcards`/`Flipcards`/`Questões` em tabela (`Assunto`, `Nível`, `Editar`, `Excluir`) |
| `/atividades` | Hub de Atividades | Privada | Escolha do tipo dentre as atividades habilitadas no Perfil |
| `/atividades/flashcards` | Sessão Flashcards | Privada | Configuração (Matéria pesquisável, Nível — ambos desativando opções sem itens, Modo tempo) → Execução → Tela de Encerramento |
| `/atividades/flipcards` | Sessão Flipcards | Privada | Tabs: **Praticar** e **Configuração** (giro automático on/off + tempo do giro em segundos) → Tela de Encerramento |
| `/atividades/quiz` | Sessão Quiz | Privada | Configuração (Matéria pesquisável, Nível, Com/Sem tempo) → 1 pergunta / 5 opções (`a`–`e`) → Tela de Encerramento |
| `/atividades/quiz-escrito` | Sessão Quiz Escrito | Privada | Configuração (Matéria pesquisável, Nível, Com/Sem tempo) → 1 pergunta + resposta escrita + avaliação IA → Tela de Encerramento |
| `/atividades/simulado` | Sessão Simulado | Privada | Configuração (Concurso, Matérias com itens, Nível com itens, Qtd perguntas, Tempo fixo) + Aviso anti-saída → Prova cronometrada → Tela de Encerramento |
| `/ranking` | Ranking e Performance | Privada | Abas: **Ranking Global** (Geral/Mês/Semana) e **Minha Evolução** (gráficos por matéria/nível e histórico) |
| `/configuracoes` | Configurações de IA (LLMs) | Privada | Seleção individual da LLM por função (`scrape_concurso`, `extract_concurso_pdf`, `generate_activity`, `generate_questions`, `evaluate_written`, `extract_questions_pdf`) |
| `/perfil` | Perfil e Preferências | Privada | Nome de exibição, avatar, toggle de visibilidade no ranking global, **escolha das atividades habilitadas para jogar**, tema |

### 2.1 Roteamento SPA e Deploy (Deep Links e Reload)

- Todas as rotas do aplicativo são resolvidas no cliente via `createBrowserRouter` (`src/app/router.tsx`).
- Para suportar acesso direto (deep links, ex.: `/estudo`, `/estudo/:materiaId`, `/concursos/:id`) e recarregamento de página (`F5`) na hospedagem estática da **Vercel**, o arquivo `vercel.json` na raiz do repositório deve declarar o rewrite de fallback (`"source": "/(.*)"` → `"destination": "/index.html"`).
- Na Vercel, arquivos estáticos existentes em `dist/` (como `/assets/*`) têm precedência sobre `rewrites`, enquanto rotas client-side carregam `/index.html` e respeitam o `ProtectedLayout` (redirecionando para `/login` quando não autenticado).
- **Critério de aceite (`CA-SPA-01`):** acessar diretamente qualquer rota válida do Mapa de Rotas (como `/estudo`) ou recarregar a página em produção não deve retornar HTTP `404` do servidor estático; deve carregar a SPA e exibir a rota correspondente (ou `/login` se sem sessão).

## 3. Fluxos Críticos de Tela

### 3.1 Fluxo: Adicionar Concurso via Link
```mermaid
flowchart LR
    A[Colar URL do Concurso] --> B[POST scrape-concurso]
    B -->|Sucesso| C[Formulário Pré-preenchido\ncom Badge 'Extraído por IA']
    B -->|Bloqueado/Erro| D[Fallback: Colar texto\nou Preencher Manual]
    D --> C
    C --> E[Revisar Geral / Específico\ne Dados do Edital]
    E --> F[Salvar no Supabase]
```

### 3.2 Fluxo: Flipcards com Aba de Configuração
- A tela `/atividades/flipcards` apresenta `Tabs` (`shadcn/ui`):
  - **Aba Praticar:** seleção de Matéria/Nível/Modo de pontuação → cartão 3D com barra regressiva de giro (quando ativo) → botões *Virar agora*, *Acertei* e *Errei*.
  - **Aba Configuração:** Switch *Ativar giro automático*, Slider/Input numérico *Tempo do giro (segundos)* (3s a 60s), persistido em `localStorage` e salvo em `activity_sessions.config`.

### 3.3 Fluxo: Simulado com Proteção de Saída de Janela
1. **Setup:** seleciona Matéria, Nível, Quantidade de perguntas e Tempo fixo (min). Exibe `Alert` de destaque explicando que **sair da aba ou janela encerra o simulado imediatamente** e que a pontuação é fixa por acerto (sem tempo).
2. **Execução:** barra superior fixa com cronômetro regressivo, progresso (`3 / 20`) e botão *Finalizar Simulado*. Navegação entre questões e marcação `a`–`e`.
3. **Encerramento (normal, tempo esgotado ou saída de janela):** exibe banner contextual do motivo, **Quantidade de acertos**, percentual, pontuação total (modo `sem_tempo`) e gabarito comentado.

### 3.4 Componente Reutilizável: `ActivitySummaryScreen` (Tela de Encerramento)
Usado por **todas as 5 atividades**:
- Card principal: **Acertos (`X / Y`)**, taxa de acerto (`%`), **Pontuação ganha (`+N pts`)**, nível e matéria.
- Badge indicando o motivo do encerramento (quando diferente de conclusão normal).
- Accordion/lista de revisão dos itens (mostrando resposta do usuário, gabarito/esperado e feedback de IA quando aplicável).
- Botões de ação: *Tentar novamente*, *Ver Ranking* e *Voltar ao Hub*.
