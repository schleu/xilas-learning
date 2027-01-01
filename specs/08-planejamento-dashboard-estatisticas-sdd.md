# 08 — Cronograma, Dashboard "Hoje" e Estatísticas (SDD)

Contrato da **Fase 8B**. Cobre **#4** (cronograma até a prova), **#5** (Dashboard "o que estudar hoje") e **#6** (histórico e estatísticas). Depende da [spec 07](07-progresso-revisao-erros-sdd.md).

---

## 1. Cronograma até a prova (#4)

### 1.1 Migration `202701010004_plano_estudo.sql`
```sql
create table public.plano_estudo (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  concurso_id uuid not null references public.concursos(id) on delete cascade,
  dias_semana smallint[] not null default '{1,2,3,4,5}', -- 0=dom..6=sáb
  minutos_por_dia integer not null default 60 check (minutos_por_dia between 15 and 600),
  assuntos_por_dia smallint not null default 1 check (assuntos_por_dia between 1 and 10),
  reserva_revisao_dias integer not null default 7, -- últimos N dias só de revisão
  inicio date not null default current_date,
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, concurso_id)
);

create table public.plano_item (
  id uuid primary key default gen_random_uuid(),
  plano_id uuid not null references public.plano_estudo(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  data date not null,
  assunto_id uuid references public.assuntos(id) on delete cascade,
  tipo text not null check (tipo in ('estudo', 'revisao', 'simulado')),
  concluido_em timestamptz,
  ordem smallint not null default 0
);
create index idx_plano_item_user_data on public.plano_item(user_id, data);
-- RLS por user_id
```

### 1.2 Algoritmo de geração (função pura `src/features/plano/gerarPlano.ts`)
Entrada: assuntos pendentes do concurso (ordenados por matéria/`ordem`), `data_prova`, configuração do plano e hoje.
1. Dias úteis = dias entre `inicio` e `data_prova - reserva_revisao_dias` que estejam em `dias_semana`.
2. **Rotação de matérias** (round-robin, como na automação BNB): a cada dia pega `assuntos_por_dia` assuntos, alternando matérias.
3. Para cada assunto agendado no dia D, agenda `revisao` em D+1, D+7 e D+30 (se ainda antes da prova).
4. Dias de reserva no fim: só `revisao` dos assuntos com mais erros, mais um `simulado` a cada 3 dias.
5. Se os dias úteis não bastarem, retorna `alerta: 'capacidade_insuficiente'` com quantos assuntos por dia seriam necessários.

**Replanejamento:** o botão "Recalcular" apaga os itens futuros não concluídos e gera de novo a partir de hoje. Itens atrasados aparecem como "Atrasado" até serem concluídos ou replanejados.

### 1.3 UI
- `ConcursoEstudoPage`: aba **"Cronograma"**, com assistente (dias da semana, minutos, assuntos por dia) → pré-visualização → salvar.
- Visões de **semana** (padrão) e **lista**. Cada item tem checkbox de concluído e link para o assunto ou a revisão.
- Concluir um item `estudo` dispara a transição `estudado` da spec 07.
- Sem `data_prova`: estado vazio pedindo para informar a data.

### Critérios de aceite
- **CA-PLAN-01:** nenhum item é agendado depois de `data_prova`.
- **CA-PLAN-02:** as matérias alternam entre dias consecutivos quando há mais de uma (teste unitário).
- **CA-PLAN-03:** recalcular preserva os itens concluídos.
- **CA-PLAN-04:** o alerta de capacidade aparece quando os dias não bastam.

---

## 2. Dashboard "Hoje" (#5)

Substitui o layout atual do `DashboardPage` (que hoje tem 4 KPIs e a lista de concursos).

### 2.1 Seções (em ordem)
1. **Contagem regressiva:** próximo concurso com `data_prova >= hoje` — "faltam N dias", com data formatada `dd/MM/yyyy` (reusar `formatDate`) e % de assuntos estudados.
2. **Plano de hoje:** `plano_item` de hoje e atrasados, com checkbox. Sem plano: CTA "Criar cronograma".
3. **Revisões devidas:** contagem do `item_review` + assuntos com `proxima_revisao_em <= hoje` → botão "Revisar agora".
4. **Continuar de onde parei:** último assunto aberto (`localStorage: xilas_last_assunto` com `{slug, assuntoId, at}`) e última sessão abandonada.
5. **Sequência (streak) e meta semanal** (seção 3.3).
6. KPIs atuais (pontos, precisão, sessões), agora em linha compacta.

### 2.2 Estados
- Cada seção tem skeleton próprio (spec [10](10-ux-geral-sdd.md) §4) e mensagem de erro com "Tentar novamente". Nunca mostrar "0" enquanto carrega.

### 2.3 Dados
- RPC `get_dashboard_today()` retornando JSON com `{ proximo_concurso, plano_hoje[], revisoes_devidas, assuntos_revisar, streak, meta_semana }`, numa única chamada.

### Critérios de aceite
- **CA-DASH-01:** o dashboard carrega com uma única RPC mais consultas locais.
- **CA-DASH-02:** sem concursos, mostra onboarding ("Cadastre seu primeiro concurso").

---

## 3. Histórico e estatísticas (#6)

### 3.1 Histórico de sessões
- Rota **`/historico`** (ou aba em `/ranking` → "Minha Evolução"): tabela paginada de `activity_sessions` (data, atividade, matéria/assunto, nível, acertos/total, pontos, duração, motivo do encerramento).
- Filtros: período, atividade, matéria. Clicar numa sessão abre um detalhe com as respostas (reusa o acordeão de revisão da spec 09).

### 3.2 Estatísticas
RPC `get_study_stats(p_from date, p_to date)`:
- `tempo_total_segundos`, `sessoes`, `precisao_media`;
- série diária `[{dia, segundos, sessoes, acertos, total}]`;
- por matéria `[{materia_id, nome, precisao, total_respostas}]`;
- **assuntos mais fracos**: top 5 com menor precisão e ≥ 5 respostas.

Gráficos sem biblioteca pesada: SVG próprio em `src/components/charts/` (`BarChart`, `LineChart`, `Heatmap`), ou `recharts` com lazy import (decidir na implementação e medir o bundle).

### 3.3 Sequência e metas
- **Dia ativo** = um dia (fuso `America/Sao_Paulo`) com ≥ 1 sessão encerrada **ou** um assunto marcado como estudado.
- `streak_atual` e `streak_recorde` calculados na RPC (gaps-and-islands).
- Meta semanal em `profiles.meta_minutos_semana integer default 300`, editável no Perfil. Barra de progresso na semana (seg–dom).
- **Heatmap** de 12 semanas (estilo GitHub) no Histórico.

### Critérios de aceite
- **CA-STAT-01:** o tempo total bate com a soma de `duracao_segundos` no período.
- **CA-STAT-02:** a sequência zera se ontem e hoje não foram dias ativos (teste de SQL ou de função espelho em TS).
- **CA-STAT-03:** o heatmap é acessível (cada célula com `aria-label` "dd/MM: N min").
