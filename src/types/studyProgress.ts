import type { AtividadeNivel } from "@/types/database";

export type SessaoOrigem =
  | "livre"
  | "assunto"
  | "revisao_srs"
  | "caderno_erros"
  | "refazer_erros";

export type ItemTipo = "flashcard" | "flipcard" | "questao";

export type AssuntoStatus = "pendente" | "estudando" | "estudado" | "revisado";

export interface UserAssuntoProgress {
  user_id: string;
  assunto_id: string;
  estudado: boolean;
  estudado_em: string | null;
  updated_at: string;
}

export interface AssuntoProgresso {
  id: string;
  user_id: string;
  assunto_id: string;
  status: AssuntoStatus;
  estudado_em: string | null;
  ultima_revisao_em: string | null;
  revisoes_count: number;
  proxima_revisao_em: string | null;
  notas: string | null;
  updated_at: string;
}

export interface ItemReview {
  id: string;
  user_id: string;
  item_ref_id: string;
  item_tipo: ItemTipo;
  materia_id: string;
  assunto_id: string | null;
  caixa: number;
  acertos_seguidos: number;
  total_erros: number;
  arquivado_erro: boolean;
  ultima_resposta_em: string | null;
  proxima_em: string;
}

export interface CadernoErroItem {
  answer_id: string;
  user_id: string;
  item_ref_id: string;
  item_tipo: ItemTipo;
  materia_id: string | null;
  materia_nome: string | null;
  materia_cor: string | null;
  assunto_id: string | null;
  assunto_titulo: string | null;
  nivel: AtividadeNivel | null;
  enunciado: string;
  resposta_usuario: string | null;
  gabarito: string | null;
  explicacao: string | null;
  total_erros: number;
  caixa: number;
  ultima_resposta_em: string;
}

export type PlanoItemTipo = "estudo" | "revisao" | "simulado";

export interface PlanoEstudo {
  id: string;
  user_id: string;
  concurso_id: string;
  dias_semana: number[];
  minutos_por_dia: number;
  assuntos_por_dia: number;
  reserva_revisao_dias: number;
  inicio: string;
  ativo: boolean;
  created_at: string;
}

export interface PlanoItem {
  id: string;
  plano_id: string;
  user_id: string;
  data: string;
  assunto_id: string | null;
  tipo: PlanoItemTipo;
  concluido_em: string | null;
  ordem: number;
}

export interface DashboardPlanoItem {
  id: string;
  plano_id: string;
  concurso_id: string;
  concurso_titulo: string;
  data: string;
  tipo: PlanoItemTipo;
  assunto_id: string | null;
  assunto_titulo: string | null;
  materia_nome: string | null;
  materia_cor: string | null;
  concluido_em: string | null;
  atrasado: boolean;
}

export interface DashboardTodayData {
  proximo_concurso: {
    id: string;
    titulo: string;
    data_prova: string;
    banca_examinadora: string | null;
    inscricao_feita: boolean;
    dias_restantes: number;
    total_assuntos: number;
    assuntos_estudados: number;
  } | null;
  plano_hoje: DashboardPlanoItem[];
  revisoes_devidas: number;
  assuntos_revisar: number;
  streak: {
    atual: number;
    recorde: number;
  };
  meta_semana: {
    minutos_estudados: number;
    meta_minutos: number;
  };
  kpis: {
    total_points: number;
    total_sessions: number;
    accuracy_rate: number;
    materias_count: number;
    concursos_count: number;
  };
}
