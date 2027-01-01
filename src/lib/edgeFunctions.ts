import { supabase } from "@/lib/supabase";
import type { AtividadeNivel } from "@/types/database";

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
