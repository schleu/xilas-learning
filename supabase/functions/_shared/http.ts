import {
  createClient,
  type SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { requireAuth, type AuthenticatedUser } from "./auth.ts";

export function buildCorsHeaders(req?: Request): Record<string, string> {
  const allowedRaw = Deno.env.get("ALLOWED_ORIGINS")?.trim();
  let allowOrigin = "*";

  if (allowedRaw) {
    const allowed = allowedRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const reqOrigin = req?.headers.get("Origin")?.trim();
    if (reqOrigin && allowed.includes(reqOrigin)) {
      allowOrigin = reqOrigin;
    } else if (allowed.length > 0) {
      allowOrigin = allowed[0]!;
    }
  }

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  };
}

export function jsonResponse(
  body: unknown,
  status = 200,
  req?: Request,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...buildCorsHeaders(req),
      "Content-Type": "application/json",
    },
  });
}

export function errorResponse(
  code: string,
  message: string,
  status = 400,
  details?: unknown,
  req?: Request,
): Response {
  return jsonResponse(
    {
      ok: false,
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    status,
    req,
  );
}

export function createSupabaseClients():
  | { adminClient: SupabaseClient; anonClient: SupabaseClient }
  | { error: string; status: number } {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return {
      error: "Variáveis de autenticação do servidor não configuradas.",
      status: 500,
    };
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const anonClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return { adminClient, anonClient };
}

export interface EdgeHandlerContext {
  req: Request;
  user?: AuthenticatedUser;
  supabase?: SupabaseClient;
  parseJson: () => Promise<unknown>;
}

export function createEdgeHandler(options: {
  methods: string[];
  requireAuth?: boolean;
  errorCode?: string;
  handler: (ctx: EdgeHandlerContext) => Promise<Response>;
}): (req: Request) => Promise<Response> {
  return async (req: Request) => {
    if (req.method === "OPTIONS") {
      return new Response("ok", { headers: buildCorsHeaders(req) });
    }
    if (!options.methods.includes(req.method)) {
      return errorResponse(
        "METHOD_NOT_ALLOWED",
        `Use ${options.methods.join(" ou ")}.`,
        405,
        undefined,
        req,
      );
    }

    let user: AuthenticatedUser | undefined;
    let supabase: SupabaseClient | undefined;
    if (options.requireAuth) {
      const auth = await requireAuth(req);
      if ("error" in auth) {
        return errorResponse("UNAUTHORIZED", auth.error, auth.status, undefined, req);
      }
      user = auth.user;
      supabase = auth.supabase;
    }

    try {
      return await options.handler({
        req,
        user,
        supabase,
        parseJson: async () => {
          try {
            return await req.json();
          } catch {
            throw new SyntaxError("Corpo JSON inválido.");
          }
        },
      });
    } catch (err) {
      if (err instanceof SyntaxError) {
        return errorResponse("INVALID_JSON", err.message, 400, undefined, req);
      }
      return errorResponse(
        options.errorCode ?? "INTERNAL_ERROR",
        err instanceof Error ? err.message : "Erro interno no servidor.",
        500,
        undefined,
        req,
      );
    }
  };
}
