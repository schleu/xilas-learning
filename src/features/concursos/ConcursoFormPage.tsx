import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  BookPlus,
  FileUp,
  Link2,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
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
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/features/auth/AuthContext";
import { scrapeConcurso } from "@/lib/edgeFunctions";
import {
  buildConcursoSlugMap,
  CONCURSO_RESERVED_SLUGS,
  resolveItemBySlugOrId,
} from "@/lib/slug";
import { supabase } from "@/lib/supabase";
import type {
  Concurso,
  ConteudoProgramatico,
  ConteudoTipo,
} from "@/types/database";

interface DraftConteudo {
  id?: string;
  tipo: ConteudoTipo;
  titulo: string;
  descricao: string;
  concluido: boolean;
}

type ImportMode = "link" | "pdf" | "texto";

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      resolve(result);
    };
    reader.onerror = () => reject(new Error("Não foi possível ler o arquivo PDF."));
    reader.readAsDataURL(file);
  });
}

function normalizeUrlForCompare(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const u = new URL(trimmed);
    const params = new URLSearchParams(u.search);
    for (const key of Array.from(params.keys())) {
      if (key.toLowerCase().startsWith("utm_") || key === "fbclid" || key === "gclid") {
        params.delete(key);
      }
    }
    const qs = params.toString();
    const path = u.pathname.replace(/\/+$/, "");
    return `${u.protocol}//${u.host.toLowerCase()}${path}${qs ? `?${qs}` : ""}`;
  } catch {
    return trimmed.toLowerCase().replace(/\/+$/, "");
  }
}

async function computeSha256Hex(input: ArrayBuffer | string): Promise<string> {
  const buffer =
    typeof input === "string" ? new TextEncoder().encode(input) : input;
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function ConcursoFormPage() {
  const { concursoSlug } = useParams<{ concursoSlug?: string }>();
  const isEditing = Boolean(concursoSlug);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const { data: allConcursos = [], isLoading: loadingConcursos } = useQuery({
    queryKey: ["concursos"],
    enabled: isEditing,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("concursos")
        .select("*")
        .order("data_prova", { ascending: true, nullsFirst: false });
      if (error) throw error;
      return data as Concurso[];
    },
  });

  const resolvedConcurso = useMemo(
    () =>
      resolveItemBySlugOrId(allConcursos, concursoSlug, (c) => c.titulo, {
        reserved: CONCURSO_RESERVED_SLUGS,
        fallbackPrefix: "concurso",
      }),
    [allConcursos, concursoSlug],
  );

  const id = resolvedConcurso.item?.id;
  const canonicalSlug = resolvedConcurso.slug;

  useEffect(() => {
    if (resolvedConcurso.matchedById && canonicalSlug) {
      navigate(`/concursos/${canonicalSlug}/editar`, { replace: true });
    }
  }, [resolvedConcurso.matchedById, canonicalSlug, navigate]);

  // Scraping state
  const [showScrapeCard, setShowScrapeCard] = useState(!isEditing);
  useEffect(() => {
    setShowScrapeCard(!isEditing);
  }, [isEditing]);
  const [importMode, setImportMode] = useState<ImportMode>("link");
  const [scrapeUrl, setScrapeUrl] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [fallbackText, setFallbackText] = useState("");
  const [scraping, setScraping] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [duplicateConcurso, setDuplicateConcurso] = useState<{
    id: string;
    slug: string;
    titulo: string;
  } | null>(null);
  const [scrapedMeta, setScrapedMeta] = useState<Record<string, unknown> | null>(
    null,
  );

  // Concurso CRUD fields
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [dataProva, setDataProva] = useState("");
  const [horarioProva, setHorarioProva] = useState("");
  const [tempoProva, setTempoProva] = useState("");
  const [dataInscricaoInicio, setDataInscricaoInicio] = useState("");
  const [dataInscricaoFim, setDataInscricaoFim] = useState("");
  const [inscricaoFeita, setInscricaoFeita] = useState(false);
  const [editalUrl, setEditalUrl] = useState("");
  const [editalResumo, setEditalResumo] = useState("");
  const [criteriosDesempate, setCriteriosDesempate] = useState("");
  const [bancaExaminadora, setBancaExaminadora] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");

  // Conteúdos programáticos (Geral & Específico)
  const [conteudos, setConteudos] = useState<DraftConteudo[]>([]);
  const [novoConteudoTipo, setNovoConteudoTipo] =
    useState<ConteudoTipo>("geral");
  const [novoConteudoTitulo, setNovoConteudoTitulo] = useState("");
  const [novoConteudoDesc, setNovoConteudoDesc] = useState("");

  const { data: existingData } = useQuery({
    queryKey: ["concurso", id],
    enabled: Boolean(id),
    queryFn: async () => {
      const [{ data: concurso, error: cErr }, { data: items, error: iErr }] =
        await Promise.all([
          supabase.from("concursos").select("*").eq("id", id!).single(),
          supabase
            .from("conteudos_programaticos")
            .select("*")
            .eq("concurso_id", id!)
            .order("ordem", { ascending: true }),
        ]);
      if (cErr) throw cErr;
      if (iErr) throw iErr;
      return {
        concurso: concurso as Concurso,
        conteudos: items as ConteudoProgramatico[],
      };
    },
  });

  useEffect(() => {
    if (!existingData) return;
    const { concurso, conteudos: items } = existingData;
    setTitulo(concurso.titulo);
    setDescricao(concurso.descricao ?? "");
    setValor(concurso.valor !== null ? String(concurso.valor) : "");
    setDataProva(concurso.data_prova ?? "");
    setHorarioProva(concurso.horario_prova ?? "");
    setTempoProva(concurso.tempo_prova ?? "");
    setDataInscricaoInicio(concurso.data_inscricao_inicio ?? "");
    setDataInscricaoFim(concurso.data_inscricao_fim ?? "");
    setInscricaoFeita(concurso.inscricao_feita);
    setEditalUrl(concurso.edital_url ?? "");
    setEditalResumo(concurso.edital_resumo ?? "");
    setCriteriosDesempate(concurso.criterios_desempate ?? "");
    setBancaExaminadora(concurso.banca_examinadora ?? "");
    setSourceUrl(concurso.source_url ?? "");
    setConteudos(
      items.map((item) => ({
        id: item.id,
        tipo: item.tipo,
        titulo: item.titulo,
        descricao: item.descricao ?? "",
        concluido: item.concluido,
      })),
    );
  }, [existingData]);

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

  const handleScrape = async (force = false) => {
    if (importMode === "link" && !scrapeUrl.trim()) {
      toast.error("Informe o link do concurso ou do edital (.pdf).");
      return;
    }
    if (importMode === "pdf" && !pdfFile) {
      toast.error("Selecione um arquivo .pdf do edital.");
      return;
    }
    if (importMode === "texto" && fallbackText.trim().length < 30) {
      toast.error("Cole ao menos 30 caracteres do texto do edital.");
      return;
    }

    setScraping(true);
    setWarnings([]);
    setDuplicateConcurso(null);
    try {
      let sourceHash: string | null = null;
      if (importMode === "pdf" && pdfFile) {
        sourceHash = await computeSha256Hex(await pdfFile.arrayBuffer());
      } else if (importMode === "texto") {
        sourceHash = await computeSha256Hex(
          fallbackText.trim().replace(/\s+/g, " ").toLowerCase(),
        );
      }

      // Verificação prévia de duplicidade antes de chamar a IA (scrape)
      if (!force && user) {
        const { data: existingList } = await supabase
          .from("concursos")
          .select("id, titulo, created_at, source_url, edital_url, scraped_metadata")
          .eq("user_id", user.id);

        if (existingList && existingList.length > 0) {
          const slugMap = buildConcursoSlugMap(
            existingList as Array<{
              id: string;
              titulo: string;
              created_at?: string | null;
            }>,
          );
          let match: { id: string; slug: string; titulo: string } | null = null;

          if (importMode === "link") {
            const targetUrl = normalizeUrlForCompare(scrapeUrl);
            const found = existingList.find((c) => {
              if (c.id === id) return false;
              const sUrl = normalizeUrlForCompare((c.source_url as string) ?? "");
              const eUrl = normalizeUrlForCompare((c.edital_url as string) ?? "");
              return (
                (sUrl && sUrl === targetUrl) || (eUrl && eUrl === targetUrl)
              );
            });
            if (found) {
              const foundId = found.id as string;
              match = {
                id: foundId,
                slug: slugMap.get(foundId) ?? foundId,
                titulo: found.titulo as string,
              };
            }
          } else if (importMode === "pdf" && pdfFile) {
            const found = existingList.find((c) => {
              if (c.id === id) return false;
              const meta = (c.scraped_metadata ?? {}) as Record<string, unknown>;
              if (sourceHash && meta.source_hash === sourceHash) return true;
              return (
                meta.pdf_file_name === pdfFile.name &&
                meta.pdf_file_size === pdfFile.size
              );
            });
            if (found) {
              const foundId = found.id as string;
              match = {
                id: foundId,
                slug: slugMap.get(foundId) ?? foundId,
                titulo: found.titulo as string,
              };
            }
          } else if (importMode === "texto" && sourceHash) {
            const found = existingList.find((c) => {
              if (c.id === id) return false;
              const meta = (c.scraped_metadata ?? {}) as Record<string, unknown>;
              return meta.source_hash === sourceHash;
            });
            if (found) {
              const foundId = found.id as string;
              match = {
                id: foundId,
                slug: slugMap.get(foundId) ?? foundId,
                titulo: found.titulo as string,
              };
            }
          }

          if (match) {
            setDuplicateConcurso(match);
            toast.warning(
              `Este concurso já está cadastrado: "${match.titulo}".`,
            );
            return;
          }
        }
      }

      let payload: {
        url?: string;
        pdfBase64?: string;
        pdfFileName?: string;
        rawTextFallback?: string;
      };

      if (importMode === "pdf" && pdfFile) {
        const pdfBase64 = await readFileAsBase64(pdfFile);
        payload = {
          pdfBase64,
          pdfFileName: pdfFile.name,
        };
      } else if (importMode === "texto") {
        payload = {
          rawTextFallback: fallbackText.trim(),
        };
      } else {
        payload = {
          url: scrapeUrl.trim(),
        };
      }

      const data = await scrapeConcurso(payload);

      setScrapedMeta({
        source_hash: sourceHash,
        pdf_file_name: importMode === "pdf" ? pdfFile?.name ?? null : null,
        pdf_file_size: importMode === "pdf" ? pdfFile?.size ?? null : null,
        imported_mode: importMode,
      });

      setTitulo(data.titulo || "");
      setDescricao(data.descricao || "");
      setValor(
        data.valor !== null && data.valor !== undefined
          ? String(data.valor)
          : "",
      );
      setDataProva(data.data_prova || "");
      setHorarioProva(data.horario_prova || "");
      setTempoProva(data.tempo_prova || "");
      setDataInscricaoInicio(data.data_inscricao_inicio || "");
      setDataInscricaoFim(data.data_inscricao_fim || "");
      setEditalUrl(data.edital_url || "");
      setCriteriosDesempate(data.criterios_desempate || "");
      setBancaExaminadora(data.banca_examinadora || "");
      setSourceUrl(
        data.source_url || (importMode === "link" ? scrapeUrl.trim() : ""),
      );
      setWarnings(data.warnings || []);

      const nextConteudos: DraftConteudo[] = [
        ...(data.conteudos_programaticos?.geral ?? []).map((item) => ({
          tipo: "geral" as const,
          titulo: item.titulo,
          descricao: item.descricao ?? "",
          concluido: false,
        })),
        ...(data.conteudos_programaticos?.especifico ?? []).map((item) => ({
          tipo: "especifico" as const,
          titulo: item.titulo,
          descricao: item.descricao ?? "",
          concluido: false,
        })),
      ];
      setConteudos(nextConteudos);
      toast.success(
        "Dados extraídos pela IA! Revise os campos abaixo antes de salvar.",
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Erro ao extrair dados.";
      toast.error(msg);
    } finally {
      setScraping(false);
    }
  };

  const addConteudo = () => {
    if (!novoConteudoTitulo.trim()) return;
    setConteudos((prev) => [
      ...prev,
      {
        tipo: novoConteudoTipo,
        titulo: novoConteudoTitulo.trim(),
        descricao: novoConteudoDesc.trim(),
        concluido: false,
      },
    ]);
    setNovoConteudoTitulo("");
    setNovoConteudoDesc("");
  };

  const createMateriaFromConteudo = async (item: DraftConteudo) => {
    if (!user) return;
    const { data: created, error } = await supabase
      .from("materias")
      .insert({
        user_id: user.id,
        concurso_id: id ?? null,
        nome: item.titulo,
        descricao: item.descricao || null,
      })
      .select("id")
      .single();
    if (error || !created) {
      toast.error(error?.message ?? "Erro ao criar matéria.");
      return;
    }

    if (item.id) {
      await supabase
        .from("conteudos_programaticos")
        .update({ materia_id: created.id as string })
        .eq("id", item.id);
    }

    queryClient.invalidateQueries({ queryKey: ["materias"] });
    queryClient.invalidateQueries({ queryKey: ["concurso", id] });
    queryClient.invalidateQueries({ queryKey: ["concurso-estudo-conteudos", id] });
    toast.success(`Matéria "${item.titulo}" criada no módulo de Estudo!`);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Usuário não autenticado.");
      const payload = {
        user_id: user.id,
        titulo: titulo.trim(),
        descricao: descricao.trim(),
        valor: valor ? Number(valor.replace(",", ".")) : null,
        data_prova: dataProva || null,
        horario_prova: horarioProva.trim() || null,
        tempo_prova: tempoProva.trim() || null,
        data_inscricao_inicio: dataInscricaoInicio || null,
        data_inscricao_fim: dataInscricaoFim || null,
        inscricao_feita: inscricaoFeita,
        edital_url: editalUrl.trim() || null,
        edital_resumo: editalResumo.trim() || null,
        criterios_desempate: criteriosDesempate.trim() || null,
        banca_examinadora: bancaExaminadora.trim() || null,
        source_url: sourceUrl.trim() || null,
        ...(scrapedMeta ? { scraped_metadata: scrapedMeta } : {}),
      };

      let concursoId = id;
      if (isEditing && concursoId) {
        const { error } = await supabase
          .from("concursos")
          .update(payload)
          .eq("id", concursoId);
        if (error) throw error;

        await supabase
          .from("conteudos_programaticos")
          .delete()
          .eq("concurso_id", concursoId);
      } else {
        const { data, error } = await supabase
          .from("concursos")
          .insert(payload)
          .select("id")
          .single();
        if (error || !data) throw error ?? new Error("Erro ao criar concurso.");
        concursoId = data.id as string;
      }

      if (conteudos.length > 0 && concursoId) {
        const rows = conteudos.map((item, idx) => ({
          concurso_id: concursoId!,
          user_id: user.id,
          tipo: item.tipo,
          titulo: item.titulo,
          descricao: item.descricao || null,
          concluido: item.concluido,
          ordem: idx,
        }));
        const { error } = await supabase
          .from("conteudos_programaticos")
          .insert(rows);
        if (error) throw error;
      }

      return concursoId;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["concursos"] });
      if (isEditing && id) {
        await queryClient.invalidateQueries({ queryKey: ["concurso", id] });
      }
      toast.success(
        isEditing ? "Concurso atualizado!" : "Concurso salvo com sucesso!",
      );
      navigate(isEditing ? `/concursos/${canonicalSlug ?? id}` : "/concursos");
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Erro ao salvar concurso.",
      );
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) {
      toast.error("Informe o título do concurso.");
      return;
    }
    saveMutation.mutate();
  };

  const gerais = conteudos
    .map((item, index) => ({ item, index }))
    .filter((x) => x.item.tipo === "geral");
  const especificos = conteudos
    .map((item, index) => ({ item, index }))
    .filter((x) => x.item.tipo === "especifico");

  if (isEditing && loadingConcursos) {
    return (
      <div className="space-y-4">
        <div className="h-14 animate-pulse rounded-xl bg-muted/40" />
        <div className="h-96 animate-pulse rounded-xl bg-muted/40" />
      </div>
    );
  }

  if (isEditing && !id) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <BookOpen className="mb-3 h-10 w-10 text-muted-foreground" />
          <h1 className="text-lg font-semibold">Concurso não encontrado</h1>
          <Button asChild className="mt-4">
            <Link to="/concursos">Voltar para Concursos</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/concursos">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {isEditing ? "Editar Concurso" : "Novo Concurso"}
            </h1>
            <p className="text-sm text-muted-foreground">
              Importe automaticamente via link, arquivo .pdf ou texto do edital.
            </p>
          </div>
        </div>
        {isEditing && id && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant={showScrapeCard ? "secondary" : "outline"}
              aria-expanded={showScrapeCard}
              onClick={() => setShowScrapeCard((prev) => !prev)}
            >
              <Sparkles className="h-4 w-4" />
              Extrair com IA
            </Button>
            <Button asChild>
              <Link to={`/concursos/${canonicalSlug ?? id}/estudar`}>
                <BookOpen className="h-4 w-4" />
                Estudar
              </Link>
            </Button>
          </div>
        )}
      </div>

      {/* Card Scraping IA (Link, PDF ou Texto) */}
      {showScrapeCard && (
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Sparkles className="h-4 w-4 text-primary" />
                  Extrair Concurso com IA (Scraping)
                </CardTitle>
                <CardDescription>
                  Extraia automaticamente descrição, banca, valor, data/horário
                  da prova, tempo de prova, critérios de desempate e conteúdos
                  programáticos (Geral e Específico).
                </CardDescription>
              </div>
              {isEditing && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Fechar extração com IA"
                  onClick={() => setShowScrapeCard(false)}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </CardHeader>
        <CardContent className="space-y-3">
          <Tabs
            value={importMode}
            onValueChange={(v) => setImportMode(v as ImportMode)}
          >
            <TabsList>
              <TabsTrigger value="link">
                <Link2 className="mr-1.5 h-3.5 w-3.5" />
                Via Link
              </TabsTrigger>
              <TabsTrigger value="pdf">
                <FileUp className="mr-1.5 h-3.5 w-3.5" />
                Via Arquivo .pdf
              </TabsTrigger>
              <TabsTrigger value="texto">Colar Texto</TabsTrigger>
            </TabsList>

            <TabsContent value="link">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  placeholder="https://exemplo.com.br/concurso-ou-edital.pdf"
                  value={scrapeUrl}
                  onChange={(e) => setScrapeUrl(e.target.value)}
                />
                <Button
                  type="button"
                  onClick={() => void handleScrape(false)}
                  disabled={scraping}
                  className="shrink-0"
                >
                  {scraping ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  Extrair com IA
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="pdf">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={handleFileChange}
                  className="cursor-pointer bg-background"
                />
                <Button
                  type="button"
                  onClick={() => void handleScrape(false)}
                  disabled={scraping || !pdfFile}
                  className="shrink-0"
                >
                  {scraping ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  Extrair do PDF
                </Button>
              </div>
              {pdfFile && (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Selecionado: <strong>{pdfFile.name}</strong> (
                  {(pdfFile.size / (1024 * 1024)).toFixed(2)} MB)
                </p>
              )}
            </TabsContent>

            <TabsContent value="texto" className="space-y-2">
              <Textarea
                rows={4}
                placeholder="Cole aqui o texto da página do concurso ou trechos do edital..."
                value={fallbackText}
                onChange={(e) => setFallbackText(e.target.value)}
                className="bg-background"
              />
              <Button
                type="button"
                onClick={() => void handleScrape(false)}
                disabled={scraping}
              >
                {scraping ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Extrair do Texto
              </Button>
            </TabsContent>
          </Tabs>

          {duplicateConcurso && (
            <Alert variant="warning">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Concurso já cadastrado</AlertTitle>
              <AlertDescription className="space-y-2">
                <p className="text-xs">
                  Já existe um concurso salvo com esta mesma origem:{" "}
                  <strong>{duplicateConcurso.titulo}</strong>. O scraping não
                  foi executado para evitar duplicidade.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" asChild>
                    <Link to={`/concursos/${duplicateConcurso.slug}`}>
                      Abrir Concurso Existente
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void handleScrape(true)}
                  >
                    Extrair novamente mesmo assim
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          )}

          {warnings.length > 0 && (
            <Alert variant="warning">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Revise antes de salvar</AlertTitle>
              <AlertDescription>
                <ul className="list-disc pl-4 space-y-1 text-xs">
                  {warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
      )}

      {/* Formulário CRUD */}
      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Dados do Concurso</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="titulo">Título / Órgão *</Label>
              <Input
                id="titulo"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ex.: DATAPREV — Analista de TI"
                required
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="descricao">Descrição</Label>
              <Textarea
                id="descricao"
                rows={3}
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Resumo das vagas, cargo, lotação e requisitos..."
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="banca">Banca Examinadora</Label>
              <Input
                id="banca"
                value={bancaExaminadora}
                onChange={(e) => setBancaExaminadora(e.target.value)}
                placeholder="Ex.: FGV, Cebraspe, FCC"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="valor">Valor da Inscrição (R$)</Label>
              <Input
                id="valor"
                type="number"
                step="0.01"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                placeholder="120.00"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dataProva">Data da Prova</Label>
              <Input
                id="dataProva"
                type="date"
                value={dataProva}
                onChange={(e) => setDataProva(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="horarioProva">Horário da Prova</Label>
                <Input
                  id="horarioProva"
                  value={horarioProva}
                  onChange={(e) => setHorarioProva(e.target.value)}
                  placeholder="Ex.: 13h às 18h"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tempoProva">Tempo de Prova</Label>
                <Input
                  id="tempoProva"
                  value={tempoProva}
                  onChange={(e) => setTempoProva(e.target.value)}
                  placeholder="Ex.: 4h30 / 5 horas"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="dataInscInicio">Inscrição (Início)</Label>
                <Input
                  id="dataInscInicio"
                  type="date"
                  value={dataInscricaoInicio}
                  onChange={(e) => setDataInscricaoInicio(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dataInscFim">Inscrição (Fim)</Label>
                <Input
                  id="dataInscFim"
                  type="date"
                  value={dataInscricaoFim}
                  onChange={(e) => setDataInscricaoFim(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="editalUrl">Link do Edital</Label>
              <Input
                id="editalUrl"
                type="url"
                value={editalUrl}
                onChange={(e) => setEditalUrl(e.target.value)}
                placeholder="https://.../edital.pdf"
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3 md:col-span-2">
              <div>
                <Label htmlFor="inscricaoFeita">Inscrição feita?</Label>
                <p className="text-xs text-muted-foreground">
                  Marque quando já tiver confirmado sua inscrição.
                </p>
              </div>
              <Switch
                id="inscricaoFeita"
                checked={inscricaoFeita}
                onCheckedChange={setInscricaoFeita}
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="criteriosDesempate">Critérios de Desempate</Label>
              <Textarea
                id="criteriosDesempate"
                rows={4}
                value={criteriosDesempate}
                onChange={(e) => setCriteriosDesempate(e.target.value)}
                placeholder="1. Idade igual ou superior a 60 anos (Estatuto do Idoso)&#10;2. Maior nota em Conhecimentos Específicos..."
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="editalResumo">Notas do Edital</Label>
              <Textarea
                id="editalResumo"
                rows={2}
                value={editalResumo}
                onChange={(e) => setEditalResumo(e.target.value)}
                placeholder="Anotações adicionais sobre o edital (redação, prova de títulos, etc.)"
              />
            </div>
          </CardContent>
        </Card>

        {/* Conteúdos Programáticos (Geral e Específico) */}
        <Card>
          <CardHeader>
            <CardTitle>Conteúdos Programáticos</CardTitle>
            <CardDescription>
              Organize os conteúdos cobrados em Geral e Específico e transforme
              qualquer item em Matéria de estudo.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Tabs
              value={novoConteudoTipo}
              onValueChange={(v) => setNovoConteudoTipo(v as ConteudoTipo)}
            >
              <TabsList>
                <TabsTrigger value="geral">
                  Geral ({gerais.length})
                </TabsTrigger>
                <TabsTrigger value="especifico">
                  Específico ({especificos.length})
                </TabsTrigger>
              </TabsList>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <Input
                  placeholder={`Título do conteúdo (${novoConteudoTipo === "geral" ? "Geral" : "Específico"})`}
                  value={novoConteudoTitulo}
                  onChange={(e) => setNovoConteudoTitulo(e.target.value)}
                />
                <Input
                  placeholder="Descrição / tópicos (opcional)"
                  value={novoConteudoDesc}
                  onChange={(e) => setNovoConteudoDesc(e.target.value)}
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={addConteudo}
                  className="shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  Adicionar
                </Button>
              </div>

              {(["geral", "especifico"] as const).map((tabTipo) => {
                const list = tabTipo === "geral" ? gerais : especificos;
                return (
                  <TabsContent key={tabTipo} value={tabTipo}>
                    {list.length === 0 ? (
                      <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                        Nenhum conteúdo{" "}
                        {tabTipo === "geral" ? "geral" : "específico"}{" "}
                        adicionado.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {list.map(({ item, index }) => (
                          <div
                            key={`${item.titulo}-${index}`}
                            className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="flex items-start gap-3">
                              <input
                                type="checkbox"
                                checked={item.concluido}
                                onChange={(e) =>
                                  setConteudos((prev) =>
                                    prev.map((c, idx) =>
                                      idx === index
                                        ? { ...c, concluido: e.target.checked }
                                        : c,
                                    ),
                                  )
                                }
                                className="mt-1 h-4 w-4 accent-primary"
                              />
                              <div>
                                <div className="flex items-center gap-2">
                                  <span
                                    className={
                                      item.concluido
                                        ? "font-medium line-through text-muted-foreground"
                                        : "font-medium"
                                    }
                                  >
                                    {item.titulo}
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className="text-[10px]"
                                  >
                                    {tabTipo === "geral"
                                      ? "Geral"
                                      : "Específico"}
                                  </Badge>
                                </div>
                                {item.descricao && (
                                  <p className="text-xs text-muted-foreground">
                                    {item.descricao}
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => createMateriaFromConteudo(item)}
                                title="Criar Matéria no módulo de Estudo"
                              >
                                <BookPlus className="h-3.5 w-3.5" />
                                Virar Matéria
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="text-destructive"
                                onClick={() =>
                                  setConteudos((prev) =>
                                    prev.filter((_, idx) => idx !== index),
                                  )
                                }
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </TabsContent>
                );
              })}
            </Tabs>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button variant="outline" type="button" asChild>
            <Link to="/concursos">Cancelar</Link>
          </Button>
          <Button type="submit" disabled={saveMutation.isPending}>
            {saveMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Salvar Concurso
          </Button>
        </div>
      </form>
    </div>
  );
}
