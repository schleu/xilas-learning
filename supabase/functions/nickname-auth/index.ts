import { z } from "https://esm.sh/zod@3.25.28";
import {
  createEdgeHandler,
  createSupabaseClients,
  errorResponse,
  jsonResponse,
} from "../_shared/http.ts";
import {
  loginLegacyEmail,
  loginWithNickname,
  registerWithNickname,
} from "./useCases.ts";

const requestSchema = z.object({
  action: z.enum(["login", "register"]),
  nickname: z.string().min(1, "Informe seu nickname."),
  password: z
    .string()
    .min(6, "A senha deve ter pelo menos 6 caracteres.")
    .max(128, "Senha muito longa."),
});

Deno.serve(
  createEdgeHandler({
    methods: ["POST"],
    errorCode: "AUTH_ERROR",
    handler: async ({ req, parseJson }) => {
      const clients = createSupabaseClients();
      if ("error" in clients) {
        return errorResponse(
          "SERVER_CONFIG_ERROR",
          clients.error,
          clients.status,
          undefined,
          req,
        );
      }

      const parsed = requestSchema.safeParse(await parseJson());
      if (!parsed.success) {
        const firstIssue = parsed.error.issues[0]?.message;
        return errorResponse(
          "INVALID_INPUT",
          firstIssue || "Dados inválidos para autenticação.",
          400,
          parsed.error.flatten(),
          req,
        );
      }

      const { action, nickname, password } = parsed.data;
      const result =
        action === "register"
          ? await registerWithNickname(clients, nickname, password)
          : nickname.trim().slice(1).includes("@")
            ? await loginLegacyEmail(clients, nickname, password)
            : await loginWithNickname(clients, nickname, password);

      if (!result.ok) {
        return errorResponse(
          result.code,
          result.message,
          result.status,
          undefined,
          req,
        );
      }

      return jsonResponse(
        {
          ok: true,
          data: {
            session: result.session,
            nickname: result.nickname,
          },
        },
        200,
        req,
      );
    },
  }),
);
