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
import { listAssuntosByMateria } from "@/data/assuntos";
import { listActivityAvailability } from "@/data/itens";
import { listMaterias } from "@/data/materias";
import { queryKeys } from "@/data/queryKeys";
import { ActivityAdvancedOptions } from "@/features/atividades/shared/ActivityAdvancedOptions";
import type { PriorizacaoModo } from "@/features/atividades/shared/activitySessionTypes";
import {
  getMaxPointsForLevel,
  LEVEL_LABELS,
} from "@/features/atividades/shared/scoring";
import { ALL_ATIVIDADE_NIVEIS } from "@/lib/activityCatalog";
import type { AtividadeNivel, AtividadeTipo, PontuacaoModo } from "@/types/database";

export interface ActivityAdvancedSetup {
  niveis: AtividadeNivel[];
  assuntoIds: string[];
  quantidade: number | "todos";
  embaralhar: boolean;
  embaralharAlternativas: boolean;
  priorizar: PriorizacaoModo;
}

interface ActivitySetupCardProps {
  activityType: AtividadeTipo;
  title: string;
  description: string;
  materiaId: string;
  onMateriaChange: (id: string) => void;
  nivel: AtividadeNivel;
  onNivelChange: (nivel: AtividadeNivel) => void;
  niveis?: AtividadeNivel[];
  onNiveisChange?: (niveis: AtividadeNivel[]) => void;
  assuntoIds?: string[];
  onAssuntoIdsChange?: (ids: string[]) => void;
  quantidade?: number | "todos";
  onQuantidadeChange?: (q: number | "todos") => void;
  embaralhar?: boolean;
  onEmbaralharChange?: (v: boolean) => void;
  embaralharAlternativas?: boolean;
  onEmbaralharAlternativasChange?: (v: boolean) => void;
  priorizar?: PriorizacaoModo;
  onPriorizarChange?: (p: PriorizacaoModo) => void;
  pontuacaoModo?: PontuacaoModo;
  onPontuacaoModoChange?: (modo: PontuacaoModo) => void;
  hideTimingOption?: boolean;
  showShuffleAlternatives?: boolean;
  extraFields?: React.ReactNode;
  onStart: () => void;
  startLabel?: string;
  starting?: boolean;
  error?: string | null;
}

export function ActivitySetupCard({
  activityType,
  title,
  description,
  materiaId,
  onMateriaChange,
  nivel,
  onNivelChange,
  niveis,
  onNiveisChange,
  assuntoIds = [],
  onAssuntoIdsChange,
  quantidade = 10,
  onQuantidadeChange,
  embaralhar = true,
  onEmbaralharChange,
  embaralharAlternativas = false,
  onEmbaralharAlternativasChange,
  priorizar = "nenhum",
  onPriorizarChange,
  pontuacaoModo = "sem_tempo",
  onPontuacaoModoChange,
  hideTimingOption = false,
  showShuffleAlternatives = false,
  extraFields,
  onStart,
  startLabel = "Iniciar Atividade",
  starting = false,
  error,
}: ActivitySetupCardProps) {
  const selectedNiveis = useMemo(
    () => (niveis && niveis.length > 0 ? niveis : [nivel]),
    [niveis, nivel],
  );

  const { data: materias = [] } = useQuery({
    queryKey: queryKeys.materias.all,
    queryFn: listMaterias,
  });

  const { data: assuntos = [] } = useQuery({
    queryKey: queryKeys.assuntos.byMateria(materiaId),
    enabled: Boolean(materiaId && onAssuntoIdsChange),
    queryFn: () => listAssuntosByMateria(materiaId),
  });

  const { data: availabilityRows = [] } = useQuery({
    queryKey: queryKeys.itens.availabilityDetailed(activityType),
    queryFn: () => listActivityAvailability(activityType),
  });

  const counts = useMemo(() => {
    const byMateria = new Map<string, number>();
    const byMateriaLevel = new Map<string, number>();
    const assuntoSet = assuntoIds.length > 0 ? new Set(assuntoIds) : null;
    let matchingCount = 0;

    for (const row of availabilityRows) {
      byMateria.set(row.materia_id, (byMateria.get(row.materia_id) ?? 0) + 1);
      if (assuntoSet && (!row.assunto_id || !assuntoSet.has(row.assunto_id))) {
        continue;
      }
      const key = `${row.materia_id}:${row.nivel}`;
      byMateriaLevel.set(key, (byMateriaLevel.get(key) ?? 0) + 1);
      if (row.materia_id === materiaId && selectedNiveis.includes(row.nivel)) {
        matchingCount += 1;
      }
    }
    return { byMateria, byMateriaLevel, matchingCount };
  }, [availabilityRows, assuntoIds, materiaId, selectedNiveis]);

  const materiaOptions: SearchableSelectOption[] = useMemo(
    () =>
      materias.map((m) => {
        const total = counts.byMateria.get(m.id) ?? 0;
        return {
          value: m.id,
          label: m.nome,
          colorDot: m.cor,
          disabled: total === 0,
          meta:
            total === 0 ? "0 itens" : `${total} ${total === 1 ? "item" : "itens"}`,
        };
      }),
    [materias, counts.byMateria],
  );

  const selectedMateriaTotal = materiaId
    ? (counts.byMateria.get(materiaId) ?? 0)
    : 0;

  useEffect(() => {
    if (!materiaId || selectedMateriaTotal === 0) return;
    const anySelectedHasItems = selectedNiveis.some(
      (n) => (counts.byMateriaLevel.get(`${materiaId}:${n}`) ?? 0) > 0,
    );
    if (anySelectedHasItems) return;
    const firstAvailable = ALL_ATIVIDADE_NIVEIS.find(
      (n) => (counts.byMateriaLevel.get(`${materiaId}:${n}`) ?? 0) > 0,
    );
    if (firstAvailable) {
      onNivelChange(firstAvailable);
      onNiveisChange?.([firstAvailable]);
    }
  }, [
    materiaId,
    selectedMateriaTotal,
    selectedNiveis,
    counts.byMateriaLevel,
    onNivelChange,
    onNiveisChange,
  ]);

  const toggleNivelChip = (n: AtividadeNivel) => {
    if (!onNiveisChange) {
      onNivelChange(n);
      return;
    }
    if (selectedNiveis.includes(n)) {
      if (selectedNiveis.length === 1) return;
      const next = selectedNiveis.filter((item) => item !== n);
      onNiveisChange(next);
      onNivelChange(next[0]!);
    } else {
      const next = [...selectedNiveis, n];
      onNiveisChange(next);
      onNivelChange(next[0]!);
    }
  };

  const maxPoints = getMaxPointsForLevel(
    selectedNiveis[selectedNiveis.length - 1] ?? nivel,
  );
  const canStart =
    Boolean(materiaId) &&
    selectedMateriaTotal > 0 &&
    counts.matchingCount > 0 &&
    !starting;

  const hasAdvancedControls = Boolean(
    onQuantidadeChange || onEmbaralharChange || onPriorizarChange || onAssuntoIdsChange,
  );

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
              onChange={(nextId) => {
                onMateriaChange(nextId);
                onAssuntoIdsChange?.([]);
              }}
              options={materiaOptions}
              placeholder="Selecione a matéria"
              searchPlaceholder="Pesquisar matéria..."
              emptyMessage="Nenhuma matéria encontrada."
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>Nível(is) *</Label>
              <Badge variant="secondary">
                {counts.matchingCount > 0
                  ? `${counts.matchingCount} disp.`
                  : `Até ${maxPoints} pts`}
              </Badge>
            </div>
            {onNiveisChange ? (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {ALL_ATIVIDADE_NIVEIS.map((n) => {
                  const lvlCount = materiaId
                    ? (counts.byMateriaLevel.get(`${materiaId}:${n}`) ?? 0)
                    : 0;
                  const active = selectedNiveis.includes(n);
                  const disabled = Boolean(materiaId) && lvlCount === 0;
                  return (
                    <button
                      key={n}
                      type="button"
                      disabled={disabled}
                      onClick={() => toggleNivelChip(n)}
                      className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "hover:bg-accent"
                      }`}
                    >
                      {LEVEL_LABELS[n]}
                      {materiaId ? ` (${lvlCount})` : ""}
                    </button>
                  );
                })}
              </div>
            ) : (
              <NativeSelect
                id="setup-nivel"
                value={nivel}
                disabled={!materiaId || selectedMateriaTotal === 0}
                onChange={(e) => onNivelChange(e.target.value as AtividadeNivel)}
              >
                {ALL_ATIVIDADE_NIVEIS.map((n) => {
                  const lvlCount = materiaId
                    ? (counts.byMateriaLevel.get(`${materiaId}:${n}`) ?? 0)
                    : 0;
                  return (
                    <option
                      key={n}
                      value={n}
                      disabled={Boolean(materiaId) && lvlCount === 0}
                    >
                      {LEVEL_LABELS[n]} ({getMaxPointsForLevel(n)} pts)
                      {materiaId ? ` — ${lvlCount}` : ""}
                    </option>
                  );
                })}
              </NativeSelect>
            )}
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
                  Valor fixo por acerto conforme o nível do item.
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

        {hasAdvancedControls && (
          <ActivityAdvancedOptions
            defaultOpen={Boolean(
              assuntoIds.length > 0 || (niveis && niveis.length > 1),
            )}
            assuntos={assuntos}
            assuntoIds={assuntoIds}
            onAssuntoIdsChange={onAssuntoIdsChange}
            quantidade={quantidade}
            onQuantidadeChange={onQuantidadeChange}
            embaralhar={embaralhar}
            onEmbaralharChange={onEmbaralharChange}
            embaralharAlternativas={embaralharAlternativas}
            onEmbaralharAlternativasChange={onEmbaralharAlternativasChange}
            showShuffleAlternatives={showShuffleAlternatives}
            priorizar={priorizar}
            onPriorizarChange={onPriorizarChange}
          />
        )}

        {extraFields}

        {error && (
          <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        )}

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
