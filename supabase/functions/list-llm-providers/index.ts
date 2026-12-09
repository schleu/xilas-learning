import { listAvailableLlmProviders } from "../_shared/ai/factory.ts";
import { requireAuth } from "../_shared/auth.ts";
import { corsHeaders, errorResponse, jsonResponse } from "../_shared/cors.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST" && req.method !== "GET") {
    return errorResponse("METHOD_NOT_ALLOWED", "Use GET ou POST.", 405);
  }

  const auth = await requireAuth(req);
  if ("error" in auth) {
    return errorResponse("UNAUTHORIZED", auth.error, auth.status);
  }

  try {
    const providers = listAvailableLlmProviders();
    return jsonResponse({ ok: true, data: { providers } });
  } catch (err) {
    return errorResponse(
      "LIST_PROVIDERS_ERROR",
      err instanceof Error ? err.message : "Erro ao listar LLMs.",
      500,
    );
  }
});
