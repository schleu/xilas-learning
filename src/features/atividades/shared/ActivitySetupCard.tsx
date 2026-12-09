import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import {
  SearchableSelect,
  type SearchableSelectOption,
} from "@/components/ui/searchable-select";
import {
  getMaxPointsForLevel,
  LEVEL_LABELS,
} from "@/features/atividades/shared/scoring";
import { supabase } from "@/lib/supabase";
import type {
  AtividadeNivel,
  AtividadeTipo,
  Materia,
  PontuacaoModo,
} from "@/types/database";

const NIVEIS: AtividadeNivel[] = [
  "iniciante",
  "intermediario",
  "avancado",
  "especialista",
];

interface ActivitySetupCardProps {
  activityType: AtividadeTipo;
  title: string;
  description: string;
  materiaId: string;
  onMateriaChange: (id: string) => void;
  nivel: AtividadeNivel;
  onNivelChange: (nivel: AtividadeNivel) => void;
  pontuacaoModo?: PontuacaoModo;
  onPontuacaoModoChange?: (modo: PontuacaoModo) => void;
  hideTimingOption?: boolean;
  extraFields?: React.ReactNode;
  onStart: () => void;
  startLabel?: string;
  starting?: boolean;
}

export function ActivitySetupCard({
  activityType,
  title,
  description,
  materiaId,
  onMateriaChange,
  nivel,
  onNivelChange,
  pontuacaoModo = "sem_tempo",
  onPontuacaoModoChange,
  hideTimingOption = false,
  extraFields,
  onStart,
  startLabel = "Iniciar Atividade",
  starting = false,
}: ActivitySetupCardProps) {
  const { data: materias = [] } = useQuery({
    queryKey: ["materias"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("materias")
        .select("*")
        .order("nome");
      if (error) throw error;
      return data as Materia[];
    },
  });

  // Consulta contagem de itens por (materia_id, nivel) para a atividade atual
  const { data: availabilityRows = [] } = useQuery({
    queryKey: ["activity-availability", activityType],
    queryFn: async () => {
      if (activityType === "flashcard") {
        const { data, error } = await supabase
          .from("flashcards")
          .select("materia_id, nivel");
        if (error) throw error;
        return (data ?? []) as Array<{
          materia_id: string;
          nivel: AtividadeNivel;
        }>;
      }
      if (activityType === "flipcard") {
        const { data, error } = await supabase
          .from("flipcards")
          .select("materia_id, nivel");
        if (error) throw error;
        return (data ?? []) as Array<{
          materia_id: string;
          nivel: AtividadeNivel;
        }>;
      }
      const qTipo =
        activityType === "quiz_escrito" ? "escrita" : "multipla_escolha";
      const { data, error } = await supabase
        .from("questoes")
        .select("materia_id, nivel")
        .eq("tipo", qTipo);
      if (error) throw error;
      return (data ?? []) as Array<{
        materia_id: string;
        nivel: AtividadeNivel;
      }>;
    },
  });

  const counts = useMemo(() => {
    const byMateria = new Map<string, number>();
    const byMateriaLevel = new Map<string, number>();
    for (const row of availabilityRows) {
      byMateria.set(row.materia_id, (byMateria.get(row.materia_id) ?? 0) + 1);
      const key = `${row.materia_id}:${row.nivel}`;
      byMateriaLevel.set(key, (byMateriaLevel.get(key) ?? 0) + 1);
    }
    return { byMateria, byMateriaLevel };
  }, [availabilityRows]);

  const materiaOptions: SearchableSelectOption[] = useMemo(
    () =>
      materias.map((m) => {
        const total = counts.byMateria.get(m.id) ?? 0;
        return {
          value: m.id,
          label: m.nome,
          colorDot: m.cor,
          disabled: total === 0,
          meta: total === 0 ? "0 itens" : `${total} ${total === 1 ? "item" : "itens"}`,
        };
      }),
    [materias, counts.byMateria],
  );

  // Se a matéria selecionada não tiver itens, limpa seleção se já carregou
  const selectedMateriaTotal = materiaId
    ? (counts.byMateria.get(materiaId) ?? 0)
    : 0;

  const selectedLevelCount = materiaId
    ? (counts.byMateriaLevel.get(`${materiaId}:${nivel}`) ?? 0)
    : 0;

  // Auto-seleciona o primeiro nível disponível quando a matéria muda e o nível atual tem 0 itens
  useEffect(() => {
    if (!materiaId || selectedMateriaTotal === 0) return;
    if (selectedLevelCount > 0) return;
    const firstAvailable = NIVEIS.find(
      (n) => (counts.byMateriaLevel.get(`${materiaId}:${n}`) ?? 0) > 0,
    );
    if (firstAvailable && firstAvailable !== nivel) {
      onNivelChange(firstAvailable);
    }
  }, [
    materiaId,
    selectedMateriaTotal,
    selectedLevelCount,
    counts.byMateriaLevel,
    nivel,
    onNivelChange,
  ]);

  const maxPoints = getMaxPointsForLevel(nivel);
  const canStart =
    Boolean(materiaId) &&
    selectedMateriaTotal > 0 &&
    selectedLevelCount > 0 &&
    !starting;

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="setup-materia">Matéria *</Label>
            <SearchableSelect
              id="setup-materia"
              value={selectedMateriaTotal > 0 ? materiaId : ""}
              onChange={onMateriaChange}
              options={materiaOptions}
              placeholder="Selecione a matéria"
              searchPlaceholder="Pesquisar matéria..."
              emptyMessage="Nenhuma matéria encontrada."
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="setup-nivel">Nível *</Label>
              <Badge variant="secondary">Até {maxPoints} pts/acerto</Badge>
            </div>
            <NativeSelect
              id="setup-nivel"
              value={nivel}
              disabled={!materiaId || selectedMateriaTotal === 0}
              onChange={(e) => onNivelChange(e.target.value as AtividadeNivel)}
            >
              {NIVEIS.map((n) => {
                const lvlCount = materiaId
                  ? (counts.byMateriaLevel.get(`${materiaId}:${n}`) ?? 0)
                  : 0;
                const isDisabled = Boolean(materiaId) && lvlCount === 0;
                return (
                  <option key={n} value={n} disabled={isDisabled}>
                    {LEVEL_LABELS[n]} ({getMaxPointsForLevel(n)} pts)
                    {materiaId ? ` — ${lvlCount}` : ""}
                  </option>
                );
              })}
            </NativeSelect>
          </div>
        </div>

        {!hideTimingOption && onPontuacaoModoChange && (
          <div className="space-y-1.5">
            <Label>Modo de Pontuação</Label>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => onPontuacaoModoChange("sem_tempo")}
                className={`rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                  pontuacaoModo === "sem_tempo"
                    ? "border-primary bg-primary/10"
                    : "hover:bg-accent"
                }`}
              >
                <div className="text-sm font-medium">Versão sem tempo</div>
                <div className="text-xs text-muted-foreground">
                  Valor fixo ({maxPoints} pts) por acerto.
                </div>
              </button>
              <button
                type="button"
                onClick={() => onPontuacaoModoChange("com_tempo")}
                className={`rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                  pontuacaoModo === "com_tempo"
                    ? "border-primary bg-primary/10"
                    : "hover:bg-accent"
                }`}
              >
                <div className="text-sm font-medium">Versão com tempo</div>
                <div className="text-xs text-muted-foreground">
                  Valor cai conforme o tempo (mín. 30%).
                </div>
              </button>
            </div>
          </div>
        )}

        {extraFields}

        <Button
          type="button"
          className="w-full"
          disabled={!canStart}
          onClick={onStart}
        >
          <Play className="h-4 w-4" />
          {startLabel}
        </Button>
      </CardContent>
    </Card>
  );
}
