export type ConteudoTipo = "geral" | "especifico";

export type AtividadeNivel =
  | "iniciante"
  | "intermediario"
  | "avancado"
  | "especialista";

export type AtividadeTipo =
  | "flashcard"
  | "flipcard"
  | "quiz"
  | "quiz_escrito"
  | "simulado";

export type PontuacaoModo = "com_tempo" | "sem_tempo";

export type ConcursoStatus =
  | "rumor"
  | "previsto"
  | "edital_publicado"
  | "inscricoes_abertas"
  | "em_andamento"
  | "arquivado";

export type QuestaoTipo = "multipla_escolha" | "certo_errado" | "escrita";

export type SessaoEncerramentoMotivo =
  | "concluido"
  | "tempo_esgotado"
  | "saida_janela"
  | "abandonado";

export type QuizOpcao = "a" | "b" | "c" | "d" | "e";

export type LLMProviderId =
  | "default"
  | "gemini_free"
  | "deepseek_free"
  | "groq_free"
  | "openrouter_free"
  | "primary"
  | "fallback";

export type {
  AssuntoProgresso,
  AssuntoStatus,
  CadernoErroItem,
  DashboardPlanoItem,
  DashboardTodayData,
  ItemReview,
  ItemTipo,
  PlanoEstudo,
  PlanoItem,
  PlanoItemTipo,
  SessaoOrigem,
  UserAssuntoProgress,
} from "./studyProgress";
import type { ItemTipo, SessaoOrigem } from "./studyProgress";

export type LLMTaskKey = "evaluate_written";

export type StudyReferenceTipo =
  | "lei"
  | "livro"
  | "artigo"
  | "site"
  | "edital"
  | "outro";

export interface StudyReference {
  titulo: string;
  tipo: StudyReferenceTipo;
  autor_ou_orgao?: string;
  url?: string;
  observacao?: string;
}

export interface StudyVideo {
  titulo: string;
  canal: string;
  duracao: string;
  url: string;
  youtube_id?: string;
  observacao?: string;
}

export type LLMPreferences = Partial<Record<LLMTaskKey, LLMProviderId>>;

export const ALL_ATIVIDADE_TIPOS: AtividadeTipo[] = [
  "flashcard",
  "flipcard",
  "quiz",
  "quiz_escrito",
  "simulado",
];

export type QuizAlternativas = Partial<Record<QuizOpcao, string | null>>;

export interface Profile {
  id: string;
  nickname?: string | null;
  display_name: string;
  avatar_url: string | null;
  show_in_global_ranking: boolean;
  enabled_activities?: AtividadeTipo[];
  llm_preferences?: LLMPreferences;
  meta_minutos_semana?: number;
  focus_mode_auto?: boolean;
  total_points: number;
  created_at: string;
  updated_at: string;
}

export interface Concurso {
  id: string;
  titulo: string;
  descricao: string;
  status?: ConcursoStatus;
  area?: string | null;
  vagas_imediatas?: number | null;
  vagas_cr?: number | null;
  vagas_resumo?: string | null;
  valor: number | null;
  data_prova: string | null;
  horario_prova: string | null;
  tempo_prova: string | null;
  data_inscricao_inicio: string | null;
  data_inscricao_fim: string | null;
  edital_url: string | null;
  edital_resumo: string | null;
  criterios_desempate: string | null;
  banca_examinadora: string | null;
  source_url: string | null;
  scraped_metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface UserConcurso {
  user_id: string;
  concurso_id: string;
  inscricao_feita: boolean;
  created_at: string;
  updated_at: string;
}

export type ConcursoWithInscricao = Concurso & { inscricao_feita: boolean };

export interface ConteudoProgramatico {
  id: string;
  concurso_id: string;
  tipo: ConteudoTipo;
  titulo: string;
  descricao: string | null;
  materia_id: string | null;
  preparar_ia?: boolean;
  preparar_ia_solicitado_em?: string | null;
  ordem: number;
  created_at: string;
}

export interface UserConteudoProgress {
  user_id: string;
  conteudo_id: string;
  concluido: boolean;
  updated_at: string;
}

export type ConteudoWithProgress = ConteudoProgramatico & { concluido: boolean };

export interface Materia {
  id: string;
  concurso_id: string | null;
  nome: string;
  descricao: string | null;
  cor: string;
  created_at: string;
  updated_at: string;
}

export interface Assunto {
  id: string;
  materia_id: string;
  codigo?: string | null;
  titulo: string;
  descricao: string;
  resumo?: string | null;
  conteudo_completo?: string | null;
  referencias?: StudyReference[] | null;
  videos?: StudyVideo[] | null;
  ordem: number;
  created_at: string;
  updated_at: string;
}

export interface Flashcard {
  id: string;
  materia_id: string;
  assunto_id: string;
  nivel: AtividadeNivel;
  topicos: string[];
  created_at: string;
  updated_at: string;
}

export interface Flipcard {
  id: string;
  materia_id: string;
  assunto_id: string | null;
  nivel: AtividadeNivel;
  pergunta: string;
  resposta: string;
  created_at: string;
  updated_at: string;
}

export interface Prova {
  id: string;
  concurso_id: string;
  titulo: string;
  ano: number | null;
  orgao: string | null;
  cargo: string | null;
  banca_examinadora: string | null;
  tipo_caderno: string | null;
  prova_url: string | null;
  gabarito_url: string | null;
  source_url: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface Questao {
  id: string;
  materia_id: string;
  assunto_id: string | null;
  prova_id?: string | null;
  numero_questao?: number | null;
  tipo: QuestaoTipo;
  nivel: AtividadeNivel;
  enunciado: string;
  alternativas: QuizAlternativas | null;
  gabarito_opcao: QuizOpcao | null;
  resposta_esperada: string | null;
  explicacao: string | null;
  created_at: string;
  updated_at: string;
}

export interface ActivitySession {
  id: string;
  user_id: string;
  materia_id: string;
  assunto_id?: string | null;
  origem?: SessaoOrigem;
  tipo: AtividadeTipo;
  nivel: AtividadeNivel;
  pontuacao_modo: PontuacaoModo;
  config: Record<string, unknown>;
  total_itens: number;
  itens_respondidos: number;
  total_acertos: number;
  pontuacao_total: number;
  duracao_segundos: number;
  encerramento_motivo: SessaoEncerramentoMotivo | null;
  iniciada_em: string;
  encerrada_em: string | null;
}

export interface ActivityAnswer {
  id: string;
  session_id: string;
  user_id: string;
  item_ref_id: string;
  assunto_id?: string | null;
  item_tipo?: ItemTipo | null;
  ordem: number;
  resposta_usuario: string | null;
  acertou: boolean;
  score_percentual: number | null;
  tempo_gasto_ms: number | null;
  pontos_ganhos: number;
  ai_feedback: string | null;
  created_at: string;
}

export interface GlobalRankingEntry {
  rank_position: number;
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  total_points: number;
  total_sessions: number;
  accuracy_rate: number;
  is_current_user: boolean;
}
