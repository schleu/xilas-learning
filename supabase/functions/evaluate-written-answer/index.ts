import { z } from "https://esm.sh/zod@3.25.28";
import { createAIProviderForTask } from "../_shared/ai/factory.ts";
import { getUserLlmPreference } from "../_shared/auth.ts";
import {
  createEdgeHandler,
  errorResponse,
  jsonResponse,
} from "../_shared/http.ts";
import { evaluateWrittenAnswerUseCase } from "./useCase.ts";

const requestSchema = z.object({
  enunciado: z.string().min(3),
  resposta_esperada: z.string().min(1),
  resposta_usuario: z.string().min(1),
  assunto_id: z.string().uuid().optional(),
  conteudo_base: z.string().optional(),
  nivel: z
    .enum(["iniciante", "intermediario", "avancado", "especialista"])
    .default("intermediario"),
});

Deno.serve(
  createEdgeHandler({
    methods: ["POST"],
    requireAuth: true,
    errorCode: "EVALUATION_ERROR",
    handler: async ({ req, user, supabase, parseJson }) => {
      const parsed = requestSchema.safeParse(await parseJson());
      if (!parsed.success) {
        return errorResponse(
          "INVALID_INPUT",
          "Dados inválidos para avaliação.",
          400,
          parsed.error.flatten(),
          req,
        );
      }

      const preferredLlm = await getUserLlmPreference(
        supabase!,
        user!.id,
        "evaluate_written",
      );
      const ai = createAIProviderForTask(preferredLlm);
      const data = await evaluateWrittenAnswerUseCase({
        supabase: supabase!,
        ai,
        ...parsed.data,
      });

      return jsonResponse({ ok: true, data }, 200, req);
    },
  }),
);
