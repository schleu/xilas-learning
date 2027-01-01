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

export type QuestaoTipo = "multipla_escolha" | "escrita";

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

export type LLMTaskKey =
  | "scrape_concurso"
  | "extract_concurso_pdf"
  | "generate_activity"
  | "generate_questions"
  | "evaluate_written"
  | "extract_questions_pdf"
  | "generate_study_content";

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

export type LLMPreferences = Partial<Record<LLMTaskKey, LLMProviderId>>;

export const ALL_ATIVIDADE_TIPOS: AtividadeTipo[] = [
  "flashcard",
  "flipcard",
  "quiz",
  "quiz_escrito",
  "simulado",
];

export interface QuizAlternativas {
  a: string;
  b: string;
  c: string;
  d: string;
  e: string;
}

export interface Profile {
  id: string;
  nickname?: string | null;
  display_name: string;
  avatar_url: string | null;
  show_in_global_ranking: boolean;
  enabled_activities?: AtividadeTipo[];
  llm_preferences?: LLMPreferences;
  total_points: number;
  created_at: string;
  updated_at: string;
}

export interface Concurso {
  id: string;
  titulo: string;
  descricao: string;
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

export interface Questao {
  id: string;
  materia_id: string;
  assunto_id: string | null;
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
