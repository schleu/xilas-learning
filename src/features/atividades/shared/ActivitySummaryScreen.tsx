import {
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  Trophy,
  XCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  calculateAccuracyRate,
  LEVEL_LABELS,
} from "@/features/atividades/shared/scoring";
import type {
  AtividadeNivel,
  PontuacaoModo,
  SessaoEncerramentoMotivo,
} from "@/types/database";

export interface SummaryReviewItem {
  id: string;
  titulo: string;
  acertou: boolean;
  pontos: number;
  detalhe?: string;
}

interface ActivitySummaryScreenProps {
  activityName: string;
  materiaNome?: string;
  nivel: AtividadeNivel;
  pontuacaoModo: PontuacaoModo;
  totalItens: number;
  totalAcertos: number;
  pontuacaoTotal: number;
  encerramentoMotivo: SessaoEncerramentoMotivo;
  reviewItems?: SummaryReviewItem[];
  onRetry: () => void;
}

const MOTIVO_COPY: Record<
  SessaoEncerramentoMotivo,
  { label: string; banner?: string; variant?: "warning" | "destructive" }
> = {
  concluido: { label: "Concluído" },
  tempo_esgotado: {
    label: "Tempo esgotado",
    banner: "O tempo limite foi atingido e a atividade foi encerrada automaticamente.",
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

export function ActivitySummaryScreen({
  activityName,
  materiaNome,
  nivel,
  pontuacaoModo,
  totalItens,
  totalAcertos,
  pontuacaoTotal,
  encerramentoMotivo,
  reviewItems = [],
  onRetry,
}: ActivitySummaryScreenProps) {
  const accuracy = calculateAccuracyRate(totalAcertos, totalItens);
  const motivoInfo = MOTIVO_COPY[encerramentoMotivo];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {motivoInfo.banner && (
        <Alert variant={motivoInfo.variant ?? "warning"}>
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>{motivoInfo.label}</AlertTitle>
          <AlertDescription>{motivoInfo.banner}</AlertDescription>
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
          <CardDescription className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {materiaNome && <Badge variant="outline">{materiaNome}</Badge>}
            <Badge variant="secondary">{LEVEL_LABELS[nivel]}</Badge>
            <Badge variant="outline">
              {pontuacaoModo === "com_tempo" ? "Com tempo" : "Sem tempo"}
            </Badge>
          </CardDescription>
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

          {reviewItems.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Resumo dos Itens</h3>
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {reviewItems.map((item, idx) => (
                  <div
                    key={`${item.id}-${idx}`}
                    className="flex items-start justify-between gap-3 rounded-lg border p-3 text-sm"
                  >
                    <div className="flex items-start gap-2.5">
                      {item.acertou ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                      )}
                      <div>
                        <p className="font-medium">{item.titulo}</p>
                        {item.detalhe && (
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {item.detalhe}
                          </p>
                        )}
                      </div>
                    </div>
                    <Badge variant={item.acertou ? "default" : "secondary"}>
                      +{item.pontos} pts
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Button onClick={onRetry}>
              <RotateCcw className="h-4 w-4" />
              Praticar novamente
            </Button>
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
