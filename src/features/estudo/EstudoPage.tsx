import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  FileUp,
  Layers,
  ListPlus,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip } from "@/components/ui/tooltip";
import { useAuth } from "@/features/auth/AuthContext";
import {
  EditMateriaModal,
  MATERIA_PRESET_COLORS,
} from "@/features/estudo/EditMateriaModal";
import { ImportPdfQuestionsModal } from "@/features/estudo/ImportPdfQuestionsModal";
import { parseAssuntosFromText } from "@/features/estudo/parseAssuntosList";
import { buildMateriaSlugMap } from "@/lib/slug";
import { supabase } from "@/lib/supabase";
import type { Concurso, Materia } from "@/types/database";

export function EstudoPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [concursoId, setConcursoId] = useState("");
  const [cor, setCor] = useState(MATERIA_PRESET_COLORS[0]);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [addCardOpen, setAddCardOpen] = useState(false);
  const [editingMateria, setEditingMateria] = useState<Materia | null>(null);

  // Bulk import by text
  const [bulkText, setBulkText] = useState("");
  const [bulkConcursoId, setBulkConcursoId] = useState("");

  const parsedGroups = useMemo(
    () => parseAssuntosFromText(bulkText),
    [bulkText],
  );

  const { data: materias = [], isLoading } = useQuery({
    queryKey: ["materias"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("materias")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Materia[];
    },
  });

  const { data: concursos = [] } = useQuery({
    queryKey: ["concursos-options"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("concursos")
        .select("id, titulo")
        .order("titulo");
      if (error) throw error;
      return data as Pick<Concurso, "id" | "titulo">[];
    },
  });

  const materiaSlugMap = useMemo(
    () => buildMateriaSlugMap(materias),
    [materias],
  );

  // Contagens de assuntos e atividades (total geral = flashcards + flipcards + questoes) por matéria
  const { data: countsByMateria } = useQuery({
    queryKey: ["estudo-counts"],
    queryFn: async () => {
      const [assuntosRes, flashcardsRes, flipcardsRes, questoesRes] =
        await Promise.all([
          supabase.from("assuntos").select("materia_id"),
          supabase.from("flashcards").select("materia_id"),
          supabase.from("flipcards").select("materia_id"),
          supabase.from("questoes").select("materia_id"),
        ]);

      const assuntosMap = new Map<string, number>();
      const atividadesMap = new Map<string, number>();

      for (const row of assuntosRes.data ?? []) {
        const id = row.materia_id as string;
        assuntosMap.set(id, (assuntosMap.get(id) ?? 0) + 1);
      }

      for (const list of [
        flashcardsRes.data ?? [],
        flipcardsRes.data ?? [],
        questoesRes.data ?? [],
      ]) {
        for (const row of list) {
          const id = row.materia_id as string;
          atividadesMap.set(id, (atividadesMap.get(id) ?? 0) + 1);
        }
      }

      return { assuntosMap, atividadesMap };
    },
  });

  const createMateria = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Usuário não autenticado.");
      const { error } = await supabase.from("materias").insert({
        user_id: user.id,
        nome: nome.trim(),
        descricao: descricao.trim() || null,
        concurso_id: concursoId || null,
        cor,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setNome("");
      setDescricao("");
      setConcursoId("");
      queryClient.invalidateQueries({ queryKey: ["materias"] });
      queryClient.invalidateQueries({ queryKey: ["estudo-counts"] });
      toast.success("Matéria criada!");
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Erro ao criar matéria.");
    },
  });

  const bulkImportMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Usuário não autenticado.");
      if (parsedGroups.length === 0) {
        throw new Error("Nenhum assunto detectado no texto informado.");
      }

      const existingByName = new Map(
        materias.map((m) => [m.nome.trim().toLowerCase(), m.id]),
      );

      let createdMaterias = 0;
      let createdAssuntos = 0;

      for (let gIdx = 0; gIdx < parsedGroups.length; gIdx += 1) {
        const group = parsedGroups[gIdx]!;
        const targetName = group.materiaNome || "Matéria Importada";
        let targetMateriaId = existingByName.get(targetName.toLowerCase());

        if (!targetMateriaId) {
          const { data: created, error: mErr } = await supabase
            .from("materias")
            .insert({
              user_id: user.id,
              concurso_id: bulkConcursoId || null,
              nome: targetName,
              cor: MATERIA_PRESET_COLORS[gIdx % MATERIA_PRESET_COLORS.length],
            })
            .select("id")
            .single();
          if (mErr || !created) throw mErr ?? new Error("Erro ao criar matéria.");
          targetMateriaId = created.id as string;
          existingByName.set(targetName.toLowerCase(), targetMateriaId);
          createdMaterias += 1;
        }

        const rows = group.assuntos.map((a, idx) => ({
          user_id: user.id,
          materia_id: targetMateriaId!,
          titulo: a.titulo,
          descricao: a.descricao,
          ordem: idx,
        }));

        if (rows.length > 0) {
          const { error: aErr } = await supabase.from("assuntos").insert(rows);
          if (aErr) throw aErr;
          createdAssuntos += rows.length;
        }
      }

      return { createdMaterias, createdAssuntos };
    },
    onSuccess: ({ createdMaterias, createdAssuntos }) => {
      setBulkText("");
      queryClient.invalidateQueries({ queryKey: ["materias"] });
      queryClient.invalidateQueries({ queryKey: ["estudo-counts"] });
      toast.success(
        `Importação concluída: ${createdMaterias} matéria(s) nova(s) e ${createdAssuntos} assunto(s) adicionado(s)!`,
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Erro ao importar lista de texto.",
      );
    },
  });

  const deleteMateria = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("materias").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["materias"] });
      queryClient.invalidateQueries({ queryKey: ["estudo-counts"] });
      toast.success("Matéria removida.");
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return;
    createMateria.mutate();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Estudo — Matérias</h1>
          <p className="text-sm text-muted-foreground">
            Organize suas matérias, importe listas de assuntos do edital ou
            provas em PDF e monte seus materiais de revisão.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => setPdfModalOpen(true)}
        >
          <FileUp className="h-4 w-4" />
          Importar PDF de Questões
        </Button>
      </div>

      {/* Card recolhível (inicia fechado) com altura fixa quando aberto no desktop */}
      <Card className={addCardOpen ? "flex flex-col md:h-[300px]" : ""}>
        <CardHeader className={addCardOpen ? "shrink-0 pb-3" : "py-3.5"}>
          <button
            type="button"
            aria-expanded={addCardOpen}
            onClick={() => setAddCardOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-2 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
          >
            <div className="min-w-0">
              <CardTitle className="text-base">
                Adicionar Matérias e Assuntos
              </CardTitle>
              {!addCardOpen && (
                <CardDescription className="mt-0.5 text-xs">
                  Criar nova matéria ou importar lista do edital
                </CardDescription>
              )}
            </div>
            {addCardOpen ? (
              <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            )}
          </button>
        </CardHeader>
        {addCardOpen && (
        <CardContent className="flex-1 overflow-hidden flex flex-col">
          <Tabs
            defaultValue="individual"
            className="flex-1 flex flex-col overflow-hidden"
          >
            <TabsList className="shrink-0 w-fit">
              <TabsTrigger value="individual">
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Nova Matéria
              </TabsTrigger>
              <TabsTrigger value="lista">
                <ListPlus className="mr-1.5 h-3.5 w-3.5" />
                Importar
              </TabsTrigger>
            </TabsList>

            <TabsContent
              value="individual"
              className="flex-1 overflow-y-auto pt-3"
            >
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="materiaNome">Nome da Matéria *</Label>
                    <Input
                      id="materiaNome"
                      placeholder="Ex.: Direito Constitucional"
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="materiaDesc">Descrição</Label>
                    <Input
                      id="materiaDesc"
                      placeholder="Resumo ou foco da disciplina"
                      value={descricao}
                      onChange={(e) => setDescricao(e.target.value)}
                    />
                  </div>
                </div>

                {/* Quebra fluida para Concurso, Cor e Botão Criar */}
                <div className="flex flex-wrap items-end gap-4">
                  <div className="min-w-[200px] flex-1 space-y-1.5">
                    <Label htmlFor="materiaConcurso">
                      Concurso (opcional)
                    </Label>
                    <NativeSelect
                      id="materiaConcurso"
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
                        />
                      ))}
                    </div>
                  </div>

                  <Button
                    type="submit"
                    className="min-w-[120px]"
                    disabled={createMateria.isPending}
                  >
                    <Plus className="h-4 w-4" />
                    Criar
                  </Button>
                </div>
              </form>
            </TabsContent>

            <TabsContent
              value="lista"
              className="flex-1 overflow-y-auto space-y-3 pt-3 pr-1"
            >
              <div className="grid gap-3 md:grid-cols-3">
                <div className="space-y-1.5 md:col-span-2">
                  <Label htmlFor="bulk-text">
                    Cole a lista de matérias e assuntos do edital
                  </Label>
                  <Textarea
                    id="bulk-text"
                    rows={4}
                    placeholder={
                      "LÍNGUA PORTUGUESA: 1 Compreensão e interpretação de textos de gêneros variados. 2 Reconhecimento de tipos e gêneros textuais. 4.1 Emprego de elementos de referenciação.\nLÍNGUA INGLESA: 1 Compreensão de textos em língua inglesa e itens gramaticais relevantes."
                    }
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                  />
                </div>
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="bulk-concurso">
                      Vincular ao Concurso (opcional)
                    </Label>
                    <NativeSelect
                      id="bulk-concurso"
                      value={bulkConcursoId}
                      onChange={(e) => setBulkConcursoId(e.target.value)}
                    >
                      <option value="">Nenhum</option>
                      {concursos.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.titulo}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>

                  <Button
                    type="button"
                    className="w-full"
                    disabled={
                      parsedGroups.length === 0 || bulkImportMutation.isPending
                    }
                    onClick={() => bulkImportMutation.mutate()}
                  >
                    {bulkImportMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ListPlus className="h-4 w-4" />
                    )}
                    Importar (
                    {parsedGroups.reduce((s, g) => s + g.assuntos.length, 0)}{" "}
                    assuntos)
                  </Button>
                </div>
              </div>

              {parsedGroups.length > 0 && (
                <div className="rounded-lg border bg-muted/30 p-3 space-y-2 text-xs">
                  <div className="font-semibold">
                    Pré-visualização detectada:
                  </div>
                  {parsedGroups.map((g, idx) => (
                    <div key={idx} className="space-y-1">
                      <Badge variant="secondary">
                        {g.materiaNome ?? "Matéria Importada"} (
                        {g.assuntos.length} assuntos)
                      </Badge>
                      <ul className="list-disc pl-5 text-muted-foreground space-y-0.5">
                        {g.assuntos.slice(0, 6).map((a, i) => (
                          <li key={i}>{a.titulo}</li>
                        ))}
                        {g.assuntos.length > 6 && (
                          <li>
                            ... e mais {g.assuntos.length - 6} assunto(s)
                          </li>
                        )}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
        )}
      </Card>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="h-36 animate-pulse bg-muted/40" />
          ))}
        </div>
      ) : materias.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <BookOpen className="mb-3 h-10 w-10 text-primary/70" />
            <h2 className="text-lg font-semibold">Nenhuma matéria ainda</h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Crie sua primeira matéria acima, importe uma lista de texto do
              edital ou converta conteúdos programáticos de um concurso.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {materias.map((m) => {
            const qtdAssuntos = countsByMateria?.assuntosMap.get(m.id) ?? 0;
            const qtdAtividades = countsByMateria?.atividadesMap.get(m.id) ?? 0;
            const materiaSlug = materiaSlugMap.get(m.id) ?? m.id;

            return (
              <Card
                key={m.id}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/estudo/${materiaSlug}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    navigate(`/estudo/${materiaSlug}`);
                  }
                }}
                className="flex flex-col justify-between cursor-pointer transition-all hover:border-primary/60 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full"
                        style={{ backgroundColor: m.cor }}
                      />
                      <CardTitle className="text-base truncate">
                        {m.nome}
                      </CardTitle>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <Tooltip content="Editar matéria">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 shrink-0 text-muted-foreground hover:text-primary"
                          aria-label="Editar matéria"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingMateria(m);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      </Tooltip>
                      <Tooltip content="Excluir matéria">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                          aria-label="Excluir matéria"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (
                              window.confirm(
                                `Excluir a matéria "${m.nome}" e todos os seus assuntos e atividades?`,
                              )
                            ) {
                              deleteMateria.mutate(m.id);
                            }
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </Tooltip>
                    </div>
                  </div>
                  {m.descricao && (
                    <CardDescription className="line-clamp-2 pt-1">
                      {m.descricao}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="secondary" className="gap-1 font-normal">
                      <BookOpen className="h-3 w-3" />
                      {qtdAssuntos}{" "}
                      {qtdAssuntos === 1 ? "assunto" : "assuntos"}
                    </Badge>
                    <Badge variant="outline" className="gap-1 font-normal">
                      <Layers className="h-3 w-3" />
                      {qtdAtividades}{" "}
                      {qtdAtividades === 1 ? "atividade" : "atividades"}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ImportPdfQuestionsModal
        open={pdfModalOpen}
        onOpenChange={setPdfModalOpen}
      />

      <EditMateriaModal
        materia={editingMateria}
        open={Boolean(editingMateria)}
        onOpenChange={(open) => !open && setEditingMateria(null)}
        concursos={concursos}
      />
    </div>
  );
}
