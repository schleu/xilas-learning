import { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Clock,
  NotebookPen,
  RefreshCw,
  RotateCcw,
  Trophy,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ReviewEntry } from "@/features/atividades/shared/activitySessionTypes";
import {
  calculateAccuracyRate,
  LEVEL_LABELS,
} from "@/features/atividades/shared/scoring";
import {
  SummaryReviewList,
  type SummaryReviewItem,
} from "@/features/atividades/shared/SummaryReviewList";
import type {
  AtividadeNivel,
  PontuacaoModo,
  SessaoEncerramentoMotivo,
} from "@/types/database";

export type { SummaryReviewItem };

interface ActivitySummaryScreenProps {
  activityName: string;
  materiaNome?: string;
  nivel: AtividadeNivel;
  pontuacaoModo: PontuacaoModo;
  totalItens: number;
  totalAcertos: number;
  pontuacaoTotal: number;
  duracaoSegundos?: number;
  previousAccuracyRate?: number | null;
  encerramentoMotivo: SessaoEncerramentoMotivo;
  reviewItems?: SummaryReviewItem[];
  reviewEntries?: ReviewEntry[];
  saveError?: string | null;
  queuedOffline?: boolean;
  backToAssuntoHref?: string | null;
  onRetry: () => void;
  onRetryErrors?: () => void;
  onRetrySave?: () => void;
}

const MOTIVO_COPY: Record<
  SessaoEncerramentoMotivo,
  { label: string; banner?: string; variant?: "warning" | "destructive" }
> = {
  concluido: { label: "Concluído" },
  tempo_esgotado: {
    label: "Tempo esgotado",
    banner:
      "O tempo limite foi atingido e a atividade foi encerrada automaticamente.",
    variant: "warning",
  },
  saida_janela: {
    label: "Saída da janela",
    banner:
      "Você saiu da aba/janela durante o simulado. A prova foi encerrada automaticamente com os acertos registrados até o momento.",
    variant: "destructive",
  },
  abandonado: {
    label: "Encerrado antecipadamente",
    banner: "A atividade foi encerrada antes de completar todos os itens.",
    variant: "warning",
  },
};

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

export function ActivitySummaryScreen({
  activityName,
  materiaNome,
  nivel,
  pontuacaoModo,
  totalItens,
  totalAcertos,
  pontuacaoTotal,
  duracaoSegundos,
  previousAccuracyRate,
  encerramentoMotivo,
  reviewItems = [],
  reviewEntries,
  saveError,
  queuedOffline = false,
  backToAssuntoHref,
  onRetry,
  onRetryErrors,
  onRetrySave,
}: ActivitySummaryScreenProps) {
  const normalizedItems: SummaryReviewItem[] = reviewEntries
    ? reviewEntries.map((entry) => ({
        id: entry.itemId,
        titulo: entry.titulo,
        acertou: entry.acertou,
        pontos: entry.pontosGanhos,
        respostaUsuario: entry.respostaUsuario,
        gabarito: entry.gabarito,
        explicacao: entry.explicacao,
      }))
    : reviewItems;

  const wrongCount = normalizedItems.filter((item) => !item.acertou).length;
  const [onlyErrors, setOnlyErrors] = useState(wrongCount > 0);

  const accuracy = calculateAccuracyRate(totalAcertos, totalItens);
  const deltaAccuracy =
    typeof previousAccuracyRate === "number"
      ? Math.round((accuracy - previousAccuracyRate) * 10) / 10
      : null;
  const motivoInfo = MOTIVO_COPY[encerramentoMotivo];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {motivoInfo.banner && (
        <Alert variant={motivoInfo.variant ?? "warning"}>
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>{motivoInfo.label}</AlertTitle>
          <AlertDescription>{motivoInfo.banner}</AlertDescription>
        </Alert>
      )}

      {saveError && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>
            {queuedOffline
              ? "Sem conexão — sessão salva localmente"
              : "Falha ao salvar a sessão"}
          </AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {queuedOffline
                ? "Não foi possível salvar agora. Tentaremos sincronizar automaticamente quando a conexão voltar."
                : saveError}
            </span>
            {onRetrySave && (
              <Button type="button" variant="outline" size="sm" onClick={onRetrySave}>
                <RefreshCw className="h-3.5 w-3.5" />
                Tentar agora
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Trophy className="h-6 w-6" />
          </div>
          <CardTitle className="text-2xl">
            Tela de Encerramento — {activityName}
          </CardTitle>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-sm text-muted-foreground">
            {materiaNome && <Badge variant="outline">{materiaNome}</Badge>}
            <Badge variant="secondary">{LEVEL_LABELS[nivel]}</Badge>
            <Badge variant="outline">
              {pontuacaoModo === "com_tempo" ? "Com tempo" : "Sem tempo"}
            </Badge>
            {typeof duracaoSegundos === "number" && (
              <Badge variant="outline" className="gap-1">
                <Clock className="h-3 w-3" />
                {formatDuration(duracaoSegundos)}
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border bg-muted/40 p-4 text-center">
              <div className="text-xs font-medium text-muted-foreground">
                Quantidade de Acertos
              </div>
              <div className="mt-1 text-3xl font-bold text-emerald-600 dark:text-emerald-400">
                {totalAcertos} / {totalItens}
              </div>
            </div>
            <div className="rounded-xl border bg-muted/40 p-4 text-center">
              <div className="text-xs font-medium text-muted-foreground">
                Aproveitamento
              </div>
              <div className="mt-1 text-3xl font-bold">{accuracy}%</div>
              {deltaAccuracy !== null && (
                <div
                  className={`mt-0.5 text-xs font-medium ${
                    deltaAccuracy >= 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-destructive"
                  }`}
                >
                  {deltaAccuracy >= 0 ? `+${deltaAccuracy}` : deltaAccuracy}% vs.
                  anterior
                </div>
              )}
            </div>
            <div className="rounded-xl border bg-muted/40 p-4 text-center">
              <div className="text-xs font-medium text-muted-foreground">
                Pontuação Ganha
              </div>
              <div className="mt-1 text-3xl font-bold text-primary">
                +{pontuacaoTotal}
              </div>
            </div>
          </div>

          {wrongCount > 0 && (
            <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-center text-xs font-medium text-amber-800 dark:text-amber-300">
              {wrongCount}{" "}
              {wrongCount === 1
                ? "item volta para revisão amanhã"
                : "itens voltam para revisão amanhã"}{" "}
              (sistema de Leitner).
            </p>
          )}

          <SummaryReviewList
            items={normalizedItems}
            wrongCount={wrongCount}
            onlyErrors={onlyErrors}
            onToggleOnlyErrors={() => setOnlyErrors((v) => !v)}
          />

          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {wrongCount > 0 && onRetryErrors && (
              <Button variant="secondary" onClick={onRetryErrors}>
                <RefreshCw className="h-4 w-4" />
                Refazer só os erros ({wrongCount})
              </Button>
            )}
            <Button onClick={onRetry}>
              <RotateCcw className="h-4 w-4" />
              Praticar novamente
            </Button>
            {backToAssuntoHref && (
              <Button variant="outline" asChild>
                <Link to={backToAssuntoHref}>
                  <BookOpen className="h-4 w-4" />
                  Voltar ao assunto
                </Link>
              </Button>
            )}
            {wrongCount > 0 && (
              <Button variant="outline" asChild>
                <Link to="/caderno-de-erros">
                  <NotebookPen className="h-4 w-4" />
                  Caderno de erros
                </Link>
              </Button>
            )}
            <Button variant="outline" asChild>
              <Link to="/ranking">
                <Trophy className="h-4 w-4" />
                Ver Ranking
              </Link>
            </Button>
            <Button variant="ghost" asChild>
              <Link to="/atividades">Voltar às Atividades</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
