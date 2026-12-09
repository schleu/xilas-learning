import { useMemo, useState, type ChangeEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, FileUp, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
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
import { LEVEL_LABELS } from "@/features/atividades/shared/scoring";
import { useAuth } from "@/features/auth/AuthContext";
import {
  extractPdfQuestions,
  type ExtractedPdfQuestion,
} from "@/lib/edgeFunctions";
import { supabase } from "@/lib/supabase";
import type { Assunto, AtividadeNivel, Materia } from "@/types/database";

const NIVEIS: AtividadeNivel[] = [
  "iniciante",
  "intermediario",
  "avancado",
  "especialista",
];

const FALLBACK_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
];

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error("Falha ao ler arquivo PDF."));
    reader.readAsDataURL(file);
  });
}

interface EditableExtractedQuestion extends ExtractedPdfQuestion {
  selected: boolean;
}

interface ImportPdfQuestionsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Quando informado, prioriza esta matéria, mas ainda permite detectar matéria/assunto em provas completas */
  defaultMateriaId?: string;
  defaultMateriaNome?: string;
}

export function ImportPdfQuestionsModal({
  open,
  onOpenChange,
  defaultMateriaId,
  defaultMateriaNome,
}: ImportPdfQuestionsModalProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState<EditableExtractedQuestion[]>([]);

  const { data: materias = [] } = useQuery({
    queryKey: ["materias"],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("materias")
        .select("*")
        .order("nome");
      if (error) throw error;
      return data as Materia[];
    },
  });

  const { data: allAssuntos = [] } = useQuery({
    queryKey: ["all-assuntos-for-pdf"],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assuntos")
        .select("*")
        .order("ordem", { ascending: true });
      if (error) throw error;
      return data as Assunto[];
    },
  });

  const assuntosByMateria = useMemo(() => {
    const map = new Map<string, Assunto[]>();
    for (const a of allAssuntos) {
      const list = map.get(a.materia_id) ?? [];
      list.push(a);
      map.set(a.materia_id, list);
    }
    return map;
  }, [allAssuntos]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setPdfFile(null);
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast.error("O arquivo PDF deve ter no máximo 15 MB.");
      e.target.value = "";
      return;
    }
    setPdfFile(file);
  };

  const handleExtract = async () => {
    if (!pdfFile) return;
    setExtracting(true);
    try {
      const pdfBase64 = await readFileAsBase64(pdfFile);
      const materiasPayload = materias.map((m) => ({
        id: m.id,
        nome: m.nome,
        assuntos: (assuntosByMateria.get(m.id) ?? []).map((a) => ({
          id: a.id,
          titulo: a.titulo,
        })),
      }));

      const targetAssuntos = defaultMateriaId
        ? (assuntosByMateria.get(defaultMateriaId) ?? []).map((a) => ({
            id: a.id,
            titulo: a.titulo,
          }))
        : [];

      const res = await extractPdfQuestions({
        pdfBase64,
        pdfFileName: pdfFile.name,
        materia_id: defaultMateriaId,
        materia_nome: defaultMateriaNome,
        materias: materiasPayload,
        assuntos: targetAssuntos,
      });

      if (res.items.length === 0) {
        toast.warning("Nenhuma questão completa foi encontrada neste PDF.");
        setItems([]);
        return;
      }

      setItems(
        res.items.map((item) => ({
          ...item,
          materia_id: item.materia_id ?? defaultMateriaId ?? null,
          selected: true,
        })),
      );
      toast.success(
        `${res.items.length} questão(ões) extraída(s)! Revise matéria, assunto e nível antes de salvar.`,
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao extrair questões do PDF.",
      );
    } finally {
      setExtracting(false);
    }
  };

  const handleSave = async () => {
    if (!user) return;
    const selected = items.filter((q) => q.selected);
    if (selected.length === 0) {
      toast.error("Selecione ao menos uma questão para salvar.");
      return;
    }

    setSaving(true);
    try {
      const materiaNameMap = new Map(
        materias.map((m) => [m.nome.trim().toLowerCase(), m.id]),
      );
      const assuntoCache = new Map<string, string>();
      for (const a of allAssuntos) {
        assuntoCache.set(
          `${a.materia_id}:${a.titulo.trim().toLowerCase()}`,
          a.id,
        );
      }

      let createdMaterias = 0;
      let createdAssuntos = 0;
      const rowsToInsert = [];

      for (const q of selected) {
        let targetMateriaId = q.materia_id || defaultMateriaId || null;

        // Cria ou reutiliza matéria sugerida se ainda não estiver vinculada
        if (!targetMateriaId) {
          const suggestedName =
            (q.materia_sugerida || defaultMateriaNome || "Geral").trim();
          const existingId = materiaNameMap.get(suggestedName.toLowerCase());
          if (existingId) {
            targetMateriaId = existingId;
          } else {
            const { data: createdMat, error: mErr } = await supabase
              .from("materias")
              .insert({
                user_id: user.id,
                nome: suggestedName,
                cor: FALLBACK_COLORS[createdMaterias % FALLBACK_COLORS.length],
              })
              .select("id")
              .single();
            if (mErr || !createdMat) {
              throw mErr ?? new Error("Erro ao criar matéria sugerida.");
            }
            targetMateriaId = createdMat.id as string;
            materiaNameMap.set(suggestedName.toLowerCase(), targetMateriaId);
            createdMaterias += 1;
          }
        }

        let targetAssuntoId = q.assunto_id || null;
        if (!targetAssuntoId && q.assunto_sugerido?.trim()) {
          const sugTitulo = q.assunto_sugerido.trim();
          const cacheKey = `${targetMateriaId}:${sugTitulo.toLowerCase()}`;
          const existingAssuntoId = assuntoCache.get(cacheKey);
          if (existingAssuntoId) {
            targetAssuntoId = existingAssuntoId;
          } else {
            const { data: createdAss, error: aErr } = await supabase
              .from("assuntos")
              .insert({
                user_id: user.id,
                materia_id: targetMateriaId,
                titulo: sugTitulo,
                descricao: "",
                ordem: 0,
              })
              .select("id")
              .single();
            if (!aErr && createdAss) {
              targetAssuntoId = createdAss.id as string;
              assuntoCache.set(cacheKey, targetAssuntoId);
              createdAssuntos += 1;
            }
          }
        }

        rowsToInsert.push({
          user_id: user.id,
          materia_id: targetMateriaId,
          assunto_id: targetAssuntoId,
          tipo: q.tipo,
          nivel: q.nivel,
          enunciado: q.enunciado,
          alternativas: q.tipo === "multipla_escolha" ? q.alternativas : null,
          gabarito_opcao:
            q.tipo === "multipla_escolha" ? q.gabarito_opcao : null,
          resposta_esperada: q.tipo === "escrita" ? q.resposta_esperada : null,
          explicacao: q.explicacao,
        });
      }

      const { error } = await supabase.from("questoes").insert(rowsToInsert);
      if (error) throw error;

      queryClient.invalidateQueries({ queryKey: ["materias"] });
      queryClient.invalidateQueries({ queryKey: ["estudo-counts"] });
      queryClient.invalidateQueries({ queryKey: ["assuntos"] });
      queryClient.invalidateQueries({ queryKey: ["questoes"] });
      queryClient.invalidateQueries({ queryKey: ["all-assuntos-for-pdf"] });

      const extras: string[] = [];
      if (createdMaterias > 0) extras.push(`${createdMaterias} matéria(s)`);
      if (createdAssuntos > 0) extras.push(`${createdAssuntos} assunto(s)`);

      toast.success(
        `${rowsToInsert.length} questão(ões) salva(s)!${extras.length ? ` Criados automaticamente: ${extras.join(" e ")}.` : ""}`,
      );
      setItems([]);
      setPdfFile(null);
      onOpenChange(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao salvar questões.",
      );
    } finally {
      setSaving(false);
    }
  };

  const selectedCount = items.filter((q) => q.selected).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileUp className="h-5 w-5 text-primary" />
            Importar PDF de Questões
          </DialogTitle>
          <DialogDescription>
            Envie um PDF de prova ou caderno de questões. O sistema identifica
            automaticamente a matéria e o assunto (usando heurística estrutural
            e IA quando necessário).
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleFileChange}
            className="cursor-pointer bg-background"
          />
          <Button
            type="button"
            disabled={!pdfFile || extracting}
            onClick={handleExtract}
            className="shrink-0"
          >
            {extracting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Extrair e Classificar
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {items.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              Selecione um arquivo <code>.pdf</code> (até 15 MB) e clique em{" "}
              <strong>Extrair e Classificar</strong>.
            </div>
          ) : (
            items.map((q, idx) => {
              const materiaAssuntos = q.materia_id
                ? (assuntosByMateria.get(q.materia_id) ?? [])
                : [];
              return (
                <div
                  key={idx}
                  className="rounded-lg border p-3 text-sm space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-2 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={q.selected}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, selected: e.target.checked }
                                : item,
                            ),
                          )
                        }
                        className="h-4 w-4 accent-primary"
                      />
                      <span>Questão #{idx + 1}</span>
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge>
                        {q.tipo === "multipla_escolha"
                          ? "Quiz (a–e)"
                          : "Quiz Escrito"}
                      </Badge>
                      {q.origem_classificacao && (
                        <Badge variant="outline">
                          {q.origem_classificacao === "heuristica"
                            ? "Detectado no PDF"
                            : "Classificado por IA"}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Matéria</Label>
                      <NativeSelect
                        value={q.materia_id ?? ""}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    materia_id: e.target.value || null,
                                    assunto_id: null,
                                  }
                                : item,
                            ),
                          )
                        }
                        className="h-8 text-xs"
                      >
                        <option value="">
                          {q.materia_sugerida
                            ? `Criar: ${q.materia_sugerida}`
                            : "Criar matéria sugerida"}
                        </option>
                        {materias.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.nome}
                          </option>
                        ))}
                      </NativeSelect>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">Assunto</Label>
                      <NativeSelect
                        value={q.assunto_id ?? ""}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    assunto_id: e.target.value || null,
                                  }
                                : item,
                            ),
                          )
                        }
                        className="h-8 text-xs"
                      >
                        <option value="">
                          {q.assunto_sugerido
                            ? `Criar: ${q.assunto_sugerido}`
                            : "Geral da matéria"}
                        </option>
                        {materiaAssuntos.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.titulo}
                          </option>
                        ))}
                      </NativeSelect>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">Nível</Label>
                      <NativeSelect
                        value={q.nivel}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    nivel: e.target.value as AtividadeNivel,
                                  }
                                : item,
                            ),
                          )
                        }
                        className="h-8 text-xs"
                      >
                        {NIVEIS.map((n) => (
                          <option key={n} value={n}>
                            {LEVEL_LABELS[n]}
                          </option>
                        ))}
                      </NativeSelect>
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed">{q.enunciado}</p>

                  {q.tipo === "multipla_escolha" && q.alternativas && (
                    <div className="grid gap-1 text-xs text-muted-foreground">
                      {(["a", "b", "c", "d", "e"] as const).map((l) => (
                        <div
                          key={l}
                          className={
                            q.gabarito_opcao === l
                              ? "font-semibold text-emerald-600 dark:text-emerald-400"
                              : ""
                          }
                        >
                          {l.toUpperCase()}) {q.alternativas![l]}
                        </div>
                      ))}
                    </div>
                  )}

                  {q.tipo === "escrita" && q.resposta_esperada && (
                    <p className="text-xs text-muted-foreground">
                      <strong>Resposta esperada:</strong> {q.resposta_esperada}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>

        <DialogFooter className="border-t pt-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Fechar
          </Button>
          {items.length > 0 && (
            <Button
              type="button"
              onClick={handleSave}
              disabled={saving || selectedCount === 0}
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              Salvar Selecionadas ({selectedCount}/{items.length})
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
