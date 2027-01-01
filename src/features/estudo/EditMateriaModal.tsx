import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { supabase } from "@/lib/supabase";
import type { Concurso, Materia } from "@/types/database";

export const MATERIA_PRESET_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
];

interface EditMateriaModalProps {
  materia: Materia | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  concursos: Pick<Concurso, "id" | "titulo">[];
  onSaved?: (updated: Materia) => void;
}

export function EditMateriaModal({
  materia,
  open,
  onOpenChange,
  concursos,
  onSaved,
}: EditMateriaModalProps) {
  const queryClient = useQueryClient();

  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [concursoId, setConcursoId] = useState("");
  const [cor, setCor] = useState(MATERIA_PRESET_COLORS[0]);

  useEffect(() => {
    if (!materia || !open) return;
    setNome(materia.nome);
    setDescricao(materia.descricao ?? "");
    setConcursoId(materia.concurso_id ?? "");
    setCor(materia.cor || MATERIA_PRESET_COLORS[0]);
  }, [materia, open]);

  const updateMateria = useMutation({
    mutationFn: async () => {
      if (!materia) throw new Error("Matéria não selecionada.");
      const { data, error } = await supabase
        .from("materias")
        .update({
          nome: nome.trim(),
          descricao: descricao.trim() || null,
          concurso_id: concursoId || null,
          cor,
        })
        .eq("id", materia.id)
        .select("*")
        .single();
      if (error || !data) {
        throw error ?? new Error("Erro ao atualizar matéria.");
      }
      return data as Materia;
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["materias"] });
      queryClient.invalidateQueries({ queryKey: ["estudo-counts"] });
      queryClient.invalidateQueries({ queryKey: ["concurso-materias"] });
      onSaved?.(updated);
      onOpenChange(false);
      toast.success("Matéria atualizada!");
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Erro ao atualizar matéria.",
      );
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return;
    updateMateria.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Editar Matéria</DialogTitle>
          <DialogDescription>
            Altere nome, descrição, concurso vinculado ou cor da disciplina.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="edit-materia-nome">Nome da Matéria *</Label>
            <Input
              id="edit-materia-nome"
              placeholder="Ex.: Direito Constitucional"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-materia-desc">Descrição</Label>
            <Input
              id="edit-materia-desc"
              placeholder="Resumo ou foco da disciplina"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-materia-concurso">Concurso (opcional)</Label>
              <NativeSelect
                id="edit-materia-concurso"
                value={concursoId}
                onChange={(e) => setConcursoId(e.target.value)}
              >
                <option value="">Nenhum</option>
                {concursos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.titulo}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label>Cor</Label>
              <div className="flex h-9 flex-wrap items-center gap-2 rounded-md border border-input bg-background px-3">
                {MATERIA_PRESET_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setCor(hex)}
                    className="h-5 w-5 rounded-full border-2 transition-transform hover:scale-110 cursor-pointer"
                    style={{
                      backgroundColor: hex,
                      borderColor:
                        cor === hex ? "var(--foreground)" : "transparent",
                    }}
                    title={`Cor ${hex}`}
                    aria-label={`Selecionar cor ${hex}`}
                  />
                ))}
              </div>
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={updateMateria.isPending}>
              {updateMateria.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
