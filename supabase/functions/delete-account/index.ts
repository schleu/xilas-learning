import { z } from "https://esm.sh/zod@3.25.28";
import {
  createEdgeHandler,
  createSupabaseClients,
  errorResponse,
  jsonResponse,
} from "../_shared/http.ts";
import { deleteUserAccount } from "./useCase.ts";

const requestSchema = z.object({
  password: z
    .string()
    .min(1, "Informe sua senha atual para confirmar a exclusão.")
    .max(128, "Senha inválida."),
});

Deno.serve(
  createEdgeHandler({
    methods: ["POST"],
    requireAuth: true,
    errorCode: "DELETE_ACCOUNT_ERROR",
    handler: async ({ req, user, parseJson }) => {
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
          firstIssue || "Dados inválidos para exclusão de conta.",
          400,
          parsed.error.flatten(),
          req,
        );
      }

      const result = await deleteUserAccount({
        adminClient: clients.adminClient,
        anonClient: clients.anonClient,
        userId: user!.id,
        userEmail: user!.email,
        password: parsed.data.password,
      });

      if (!result.ok) {
        return errorResponse(
          result.code,
          result.message,
          result.status,
          undefined,
          req,
        );
      }

      return jsonResponse({ ok: true, data: { deleted: true } }, 200, req);
    },
  }),
);
