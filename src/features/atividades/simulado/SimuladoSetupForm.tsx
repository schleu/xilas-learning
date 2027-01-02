import { useMemo, useState } from "react";
import { AlertTriangle, Play, Search } from "lucide-react";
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
import { NativeSelect } from "@/components/ui/native-select";
import type { ConcursoOption } from "@/data/concursos";
import type { AvailabilityRow } from "@/data/itens";
import {
  getMaxPointsForLevel,
  LEVEL_LABELS,
} from "@/features/atividades/shared/scoring";
import { ALL_ATIVIDADE_NIVEIS } from "@/lib/activityCatalog";
import { normalizeSearchText } from "@/lib/text";
import type { AtividadeNivel, Materia } from "@/types/database";

interface SimuladoSetupFormProps {
  concursos: ConcursoOption[];
  materias: Materia[];
  availability: AvailabilityRow[];
  concursoId: string;
  onConcursoChange: (id: string) => void;
  selectedMateriaIds: string[];
  onToggleMateria: (id: string) => void;
  nivel: AtividadeNivel;
  onNivelChange: (nivel: AtividadeNivel) => void;
  qtdPerguntas: number;
  onQtdPerguntasChange: (n: number) => void;
  tempoMinutos: number;
  onTempoMinutosChange: (n: number) => void;
  starting: boolean;
  error?: string | null;
  onStart: () => void;
}

export function SimuladoSetupForm({
  concursos,
  materias,
  availability,
  concursoId,
  onConcursoChange,
  selectedMateriaIds,
  onToggleMateria,
  nivel,
  onNivelChange,
  qtdPerguntas,
  onQtdPerguntasChange,
  tempoMinutos,
  onTempoMinutosChange,
  starting,
  error,
  onStart,
}: SimuladoSetupFormProps) {
  const [search, setSearch] = useState("");

  const countsByMateria = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of availability) {
      map.set(row.materia_id, (map.get(row.materia_id) ?? 0) + 1);
    }
    return map;
  }, [availability]);

  const countsByLevel = useMemo(() => {
    const selectedSet = new Set(selectedMateriaIds);
    const map = new Map<AtividadeNivel, number>();
    for (const row of availability) {
      if (selectedSet.size > 0 && !selectedSet.has(row.materia_id)) continue;
      map.set(row.nivel, (map.get(row.nivel) ?? 0) + 1);
    }
    return map;
  }, [availability, selectedMateriaIds]);

  const filteredMaterias = useMemo(() => {
    const q = normalizeSearchText(search);
    if (!q) return materias;
    return materias.filter((m) => normalizeSearchText(m.nome).includes(q));
  }, [materias, search]);

  const availableForSelection = countsByLevel.get(nivel) ?? 0;
  const canStart =
    selectedMateriaIds.length > 0 && availableForSelection > 0 && !starting;

  return (
    <div className="max-w-3xl space-y-4">
      <Alert variant="warning">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Regra de Foco do Simulado</AlertTitle>
        <AlertDescription>
          Se você sair desta aba ou janela, o simulado será encerrado
          automaticamente e o resultado atual será exibido. A pontuação é fixa
          por acerto (modo sem tempo).
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle>Configurar Simulado</CardTitle>
          <CardDescription>
            Selecione um concurso (opcional) ou escolha manualmente as matérias,
            nível, quantidade de questões e tempo limite.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {concursos.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="simulado-concurso">
                Concurso (pré-seleciona matérias)
              </Label>
              <NativeSelect
                id="simulado-concurso"
                value={concursoId}
                onChange={(e) => onConcursoChange(e.target.value)}
              >
                <option value="">Seleção manual de matérias</option>
                {concursos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.titulo}
                  </option>
                ))}
              </NativeSelect>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Matérias * ({selectedMateriaIds.length} selecionadas)</Label>
              <div className="relative w-52">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filtrar matérias..."
                  className="h-8 pl-8 text-xs"
                />
              </div>
            </div>
            <div className="grid max-h-52 gap-2 overflow-y-auto rounded-lg border p-2.5 sm:grid-cols-2">
              {filteredMaterias.map((m) => {
                const count = countsByMateria.get(m.id) ?? 0;
                const checked = selectedMateriaIds.includes(m.id);
                const disabled = count === 0;
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => onToggleMateria(m.id)}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
                      checked
                        ? "border-primary bg-primary/10 font-medium"
                        : "hover:bg-accent"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: m.cor }}
                      />
                      <span className="truncate">{m.nome}</span>
                    </span>
                    <Badge variant="outline" className="shrink-0 text-[10px]">
                      {count}
                    </Badge>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="simulado-nivel">Nível *</Label>
              <NativeSelect
                id="simulado-nivel"
                value={nivel}
                onChange={(e) => onNivelChange(e.target.value as AtividadeNivel)}
              >
                {ALL_ATIVIDADE_NIVEIS.map((n) => {
                  const lvlCount = countsByLevel.get(n) ?? 0;
                  return (
                    <option
                      key={n}
                      value={n}
                      disabled={selectedMateriaIds.length > 0 && lvlCount === 0}
                    >
                      {LEVEL_LABELS[n]} ({getMaxPointsForLevel(n)} pts) —{" "}
                      {lvlCount}
                    </option>
                  );
                })}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="simulado-qtd">Quantidade de perguntas</Label>
              <Input
                id="simulado-qtd"
                type="number"
                min={1}
                max={Math.max(1, availableForSelection || 100)}
                value={qtdPerguntas}
                onChange={(e) =>
                  onQtdPerguntasChange(Math.max(1, Number(e.target.value) || 1))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="simulado-tempo">Tempo fixo (min)</Label>
              <Input
                id="simulado-tempo"
                type="number"
                min={1}
                max={240}
                value={tempoMinutos}
                onChange={(e) =>
                  onTempoMinutosChange(
                    Math.max(1, Math.min(240, Number(e.target.value) || 10)),
                  )
                }
              />
            </div>
          </div>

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
            Iniciar Simulado ({Math.min(qtdPerguntas, availableForSelection)}{" "}
            questões • {tempoMinutos} min)
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
