import { listAvailableLlmProviders } from "../_shared/ai/factory.ts";
import { createEdgeHandler, jsonResponse } from "../_shared/http.ts";

Deno.serve(
  createEdgeHandler({
    methods: ["GET", "POST"],
    requireAuth: true,
    errorCode: "LIST_PROVIDERS_ERROR",
    handler: async ({ req }) => {
      const providers = listAvailableLlmProviders();
      return jsonResponse({ ok: true, data: { providers } }, 200, req);
    },
  }),
);
