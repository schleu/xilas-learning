import { useMemo, useState } from "react";
import { AlertTriangle, Calendar, Check, RefreshCw } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatConcursoDate } from "@/features/concursos/concursoFormat";
import {
  gerarPlano,
  type GerarPlanoResult,
} from "@/features/plano/gerarPlano";
import { toDateIso } from "@/features/progresso/assuntoProgress";
import type { Assunto } from "@/types/database";

const WEEKDAYS = [
  { value: 0, label: "Dom" },
  { value: 1, label: "Seg" },
  { value: 2, label: "Ter" },
  { value: 3, label: "Qua" },
  { value: 4, label: "Qui" },
  { value: 5, label: "Sex" },
  { value: 6, label: "Sáb" },
];

interface PlanoWizardProps {
  dataProva: string;
  assuntos: Assunto[];
  studiedAssuntoIds: Set<string>;
  saving: boolean;
  onSave: (payload: {
    diasSemana: number[];
    minutosPorDia: number;
    assuntosPorDia: number;
    reservaRevisaoDias: number;
    inicio: string;
    result: GerarPlanoResult;
  }) => void;
  onCancel?: () => void;
}

export function PlanoWizard({
  dataProva,
  assuntos,
  studiedAssuntoIds,
  saving,
  onSave,
  onCancel,
}: PlanoWizardProps) {
  const [diasSemana, setDiasSemana] = useState<number[]>([1, 2, 3, 4, 5]);
  const [minutosPorDia, setMinutosPorDia] = useState(60);
  const [assuntosPorDia, setAssuntosPorDia] = useState(1);
  const [reservaRevisaoDias, setReservaRevisaoDias] = useState(7);

  const todayIso = toDateIso(new Date());

  const assuntosPendentes = useMemo(
    () =>
      assuntos
        .filter((a) => !studiedAssuntoIds.has(a.id))
        .map((a) => ({ id: a.id, materia_id: a.materia_id, ordem: a.ordem })),
    [assuntos, studiedAssuntoIds],
  );

  const preview = useMemo(
    () =>
      gerarPlano({
        assuntosPendentes,
        dataProva,
        inicio: todayIso,
        diasSemana,
        assuntosPorDia,
        reservaRevisaoDias,
      }),
    [
      assuntosPendentes,
      assuntosPorDia,
      dataProva,
      diasSemana,
      reservaRevisaoDias,
      todayIso,
    ],
  );

  const toggleDay = (day: number) => {
    setDiasSemana((prev) =>
      prev.includes(day)
        ? prev.length > 1
          ? prev.filter((d) => d !== day)
          : prev
        : [...prev, day].sort((a, b) => a - b),
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Calendar className="h-4 w-4 text-primary" />
          Gerar Cronograma até a Prova ({formatConcursoDate(dataProva)})
        </CardTitle>
        <CardDescription>
          {assuntosPendentes.length} assunto(s) pendente(s) serão distribuídos
          em rotação entre matérias com revisões em D+1, D+7 e D+30.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label>Dias de estudo na semana</Label>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAYS.map((d) => {
              const active = diasSemana.includes(d.value);
              return (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => toggleDay(d.value)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "hover:bg-accent"
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="plano-min">Minutos por dia</Label>
            <Input
              id="plano-min"
              type="number"
              min={15}
              max={600}
              step={15}
              value={minutosPorDia}
              onChange={(e) =>
                setMinutosPorDia(Math.max(15, Number(e.target.value) || 60))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="plano-apd">Assuntos por dia</Label>
            <Input
              id="plano-apd"
              type="number"
              min={1}
              max={10}
              value={assuntosPorDia}
              onChange={(e) =>
                setAssuntosPorDia(
                  Math.max(1, Math.min(10, Number(e.target.value) || 1)),
                )
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="plano-res">Reserva final (dias)</Label>
            <Input
              id="plano-res"
              type="number"
              min={0}
              max={60}
              value={reservaRevisaoDias}
              onChange={(e) =>
                setReservaRevisaoDias(
                  Math.max(0, Math.min(60, Number(e.target.value) || 0)),
                )
              }
            />
          </div>
        </div>

        {preview.alerta === "capacidade_insuficiente" && (
          <Alert variant="warning">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Capacidade insuficiente</AlertTitle>
            <AlertDescription>
              Com a configuração atual não cabem todos os assuntos antes da
              prova. Recomendado:{" "}
              <strong>{preview.assuntosPorDiaNecessario} assunto(s)/dia</strong>{" "}
              (ou adicione mais dias da semana).
            </AlertDescription>
          </Alert>
        )}

        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/30 p-3 text-xs">
          <Badge variant="outline">{preview.diasUteis} dias úteis</Badge>
          <Badge variant="outline">{preview.diasReserva} dias de reserva</Badge>
          <Badge variant="secondary">
            {preview.items.length} tarefas geradas
          </Badge>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={saving || preview.items.length === 0}
            onClick={() =>
              onSave({
                diasSemana,
                minutosPorDia,
                assuntosPorDia,
                reservaRevisaoDias,
                inicio: todayIso,
                result: preview,
              })
            }
          >
            {saving ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            Salvar Cronograma
          </Button>
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancelar
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
