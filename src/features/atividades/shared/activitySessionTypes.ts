import type {
  AtividadeNivel,
  AtividadeTipo,
  ItemTipo,
  PontuacaoModo,
  SessaoEncerramentoMotivo,
  SessaoOrigem,
} from "@/types/database";

export type ActivitySessionPhase =
  | "setup"
  | "loading"
  | "running"
  | "saving"
  | "summary";

export type PriorizacaoModo = "nenhum" | "nunca_vistos" | "mais_errados";

export interface SessionConfig {
  userId: string;
  materiaId: string;
  materiaIds?: string[];
  assuntoId?: string | null;
  niveis: AtividadeNivel[];
  assuntoIds?: string[];
  pontuacaoModo: PontuacaoModo;
  quantidade?: number | "todos";
  embaralhar?: boolean;
  embaralharAlternativas?: boolean;
  priorizar?: PriorizacaoModo;
  origem?: SessaoOrigem;
  referenceSeconds?: number;
  autoAdvance?: boolean;
  extra?: Record<string, unknown>;
  onSaved?: (sessionId: string) => void;
}

export interface ReviewEntry {
  itemId: string;
  titulo: string;
  respostaUsuario: string | null;
  gabarito: string;
  explicacao?: string | null;
  acertou: boolean;
  pontosGanhos: number;
}

export interface EvaluatedAnswer {
  acertou: boolean;
  respostaUsuario: string | null;
  scorePercentual?: number | null;
  feedback?: string | null;
}

export interface RecordedAnswer<TItem, TAnswer> {
  item: TItem;
  rawAnswer: TAnswer;
  respostaUsuario: string | null;
  acertou: boolean;
  scorePercentual: number | null;
  feedback: string | null;
  tempoGastoMs: number;
  pontosGanhos: number;
  ordem: number;
}

export interface SessionItemBase {
  id: string;
  nivel: AtividadeNivel;
  assunto_id?: string | null;
}

export interface ActivityAdapter<TItem extends SessionItemBase, TAnswer> {
  tipo: AtividadeTipo;
  itemTipo: ItemTipo;
  loadItems(config: SessionConfig): Promise<TItem[]>;
  evaluate(item: TItem, answer: TAnswer): Promise<EvaluatedAnswer>;
  toReviewEntry(
    item: TItem,
    answer: TAnswer,
    evaluated: EvaluatedAnswer,
    pontosGanhos: number,
  ): ReviewEntry;
}

export interface ActivitySessionSummary {
  sessionId: string | null;
  totalItens: number;
  itensRespondidos: number;
  totalAcertos: number;
  taxaAcerto: number;
  pontuacaoTotal: number;
  duracaoSegundos: number;
  motivo: SessaoEncerramentoMotivo;
  saveError: string | null;
  queuedOffline?: boolean;
  reviewEntries: ReviewEntry[];
}

export function getPredominantNivel(
  items: readonly SessionItemBase[],
  fallback: AtividadeNivel,
): AtividadeNivel {
  if (items.length === 0) return fallback;
  const counts = new Map<AtividadeNivel, number>();
  for (const item of items) {
    counts.set(item.nivel, (counts.get(item.nivel) ?? 0) + 1);
  }
  let best = fallback;
  let max = -1;
  for (const [nivel, count] of counts.entries()) {
    if (count > max) {
      max = count;
      best = nivel;
    }
  }
  return best;
}
