import { supabase } from "@/lib/supabase";
import type {
  AtividadeNivel,
  QuizAlternativas,
  QuizOpcao,
  StudyReference,
} from "@/types/database";

interface EdgeEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

async function invokeFunction<T>(
  name: string,
  body: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await supabase.functions.invoke<EdgeEnvelope<T>>(
    name,
    { body },
  );

  if (error) {
    let detailedMessage = error.message || `Falha ao chamar Edge Function ${name}.`;
    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === "function") {
      try {
        const errBody = (await context.clone().json()) as EdgeEnvelope<unknown>;
        if (errBody?.error?.message) {
          detailedMessage = errBody.error.message;
        }
      } catch {
        try {
          const errText = await context.text();
          if (errText) detailedMessage = errText.slice(0, 300);
        } catch {
          // keep original error message
        }
      }
    }
    throw new Error(detailedMessage);
  }
  if (!data?.ok || !data.data) {
    throw new Error(
      data?.error?.message || `Resposta inválida da Edge Function ${name}.`,
    );
  }
  return data.data;
}

export interface ScrapedConcursoResult {
  titulo: string;
  descricao: string;
  valor: number | null;
  data_prova: string | null;
  horario_prova: string | null;
  tempo_prova: string | null;
  data_inscricao_inicio: string | null;
  data_inscricao_fim: string | null;
  edital_url: string | null;
  criterios_desempate: string | null;
  banca_examinadora: string | null;
  source_url: string | null;
  conteudos_programaticos: {
    geral: Array<{ titulo: string; descricao?: string | null }>;
    especifico: Array<{ titulo: string; descricao?: string | null }>;
  };
  warnings: string[];
}

export function scrapeConcurso(payload: {
  url?: string;
  pdfBase64?: string;
  pdfFileName?: string;
  rawTextFallback?: string;
}) {
  return invokeFunction<ScrapedConcursoResult>("scrape-concurso", payload);
}

export interface WrittenEvaluationResult {
  veredito: "correta" | "parcial" | "incorreta";
  acertou: boolean;
  score_percentual: number;
  feedback: string;
  pontos_acertados: string[];
  pontos_faltantes: string[];
}

export function evaluateWrittenAnswer(payload: {
  enunciado: string;
  resposta_esperada: string;
  resposta_usuario: string;
  assunto_id?: string;
  conteudo_base?: string;
  nivel: AtividadeNivel;
}) {
  return invokeFunction<WrittenEvaluationResult>(
    "evaluate-written-answer",
    payload,
  );
}

export type GeneratedFlashcard = { topicos: string[] };
export type GeneratedFlipcard = { pergunta: string; resposta: string };
export type GeneratedQuiz = {
  enunciado: string;
  alternativas: QuizAlternativas;
  gabarito_opcao: QuizOpcao;
  explicacao: string;
};
export type GeneratedQuizEscrito = {
  enunciado: string;
  resposta_esperada: string;
  explicacao: string;
};

export function generateActivityContent<T>(payload: {
  tipo: "flashcard" | "flipcard" | "quiz" | "quiz_escrito";
  materia_nome: string;
  assunto_id?: string;
  assunto_titulo: string;
  assunto_descricao: string;
  assunto_resumo?: string;
  assunto_conteudo?: string;
  nivel: AtividadeNivel;
  quantidade: number;
  existing_items?: string[];
}) {
  return invokeFunction<{ items: T[] }>("generate-activity-content", payload);
}

export interface ExtractedPdfQuestion {
  tipo: "multipla_escolha" | "escrita";
  nivel: AtividadeNivel;
  materia_id: string | null;
  materia_sugerida: string | null;
  assunto_id: string | null;
  assunto_sugerido: string | null;
  origem_classificacao?: "heuristica" | "ia";
  enunciado: string;
  alternativas: QuizAlternativas | null;
  gabarito_opcao: QuizOpcao | null;
  resposta_esperada: string | null;
  explicacao: string | null;
}

export function extractPdfQuestions(payload: {
  pdfBase64: string;
  pdfFileName?: string;
  materia_id?: string;
  materia_nome?: string;
  materias?: Array<{
    id: string;
    nome: string;
    assuntos: Array<{ id: string; titulo: string }>;
  }>;
  assuntos?: Array<{ id: string; titulo: string }>;
}) {
  return invokeFunction<{ items: ExtractedPdfQuestion[] }>(
    "extract-pdf-questions",
    payload,
  );
}

export interface LlmProviderCatalogItem {
  id: string;
  label: string;
  description: string;
  model: string;
  available: boolean;
}

export function listLlmProviders() {
  return invokeFunction<{ providers: LlmProviderCatalogItem[] }>(
    "list-llm-providers",
    {},
  );
}

export interface GeneratedStudyContent {
  resumo: string;
  conteudo_completo: string;
  referencias: StudyReference[];
}

export interface NicknameAuthResult {
  session: {
    access_token: string;
    refresh_token: string;
  };
  nickname: string;
}

export function authenticateWithNickname(payload: {
  action: "login" | "register";
  nickname: string;
  password: string;
}) {
  return invokeFunction<NicknameAuthResult>("nickname-auth", payload);
}

export function deleteAccount(payload: { password: string }) {
  return invokeFunction<{ deleted: boolean }>("delete-account", payload);
}

export function generateStudyContent(payload: {
  concurso_titulo?: string;
  banca_examinadora?: string;
  materia_nome: string;
  assunto_titulo: string;
  assunto_descricao?: string;
}) {
  return invokeFunction<GeneratedStudyContent>(
    "generate-study-content",
    payload,
  );
}
