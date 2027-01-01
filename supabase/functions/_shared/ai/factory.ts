import { AnthropicAdapter } from "./anthropic.adapter.ts";
import { GeminiAdapter } from "./gemini.adapter.ts";
import { MockAIAdapter } from "./mock.adapter.ts";
import { OpenAIAdapter } from "./openai.adapter.ts";
import type {
  AIGenerateRequest,
  AIProvider,
  AIProviderConfig,
  AIStructuredRequest,
  SupportedAIProvider,
} from "./types.ts";

const DEFAULT_MODELS: Record<SupportedAIProvider, string> = {
  gemini: "gemini-2.5-flash",
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-haiku-latest",
  openai_compatible: "gpt-4o-mini",
};

const OPENROUTER_RESILIENT_FREE_MODELS = [
  "openrouter/free",
  "nvidia/nemotron-3.5-lightning:free",
  "inclusionai/ling-3.2-flash:free",
  "baidu/ernie-5.5-flash-preview:free",
  "nvidia/nemotron-3.5-super-vl:free",
  "google/gemma-4-31b-it:free",
  "google/gemma-4-26b-a4b-it:free",
];

export interface LlmProviderCatalogItem {
  id: string;
  label: string;
  description: string;
  model: string;
  available: boolean;
}

function getTimeoutMs(): number {
  const rawTimeout = Number(
    Deno.env.get("LLM_PRIMARY_TIMEOUT_MS") ||
      Deno.env.get("AI_TIMEOUT_MS") ||
      "45000",
  );
  return Number.isFinite(rawTimeout) && rawTimeout > 0 ? rawTimeout : 45000;
}

function inferProvider(
  explicitEnv?: string,
  baseUrl?: string,
): SupportedAIProvider {
  const explicit = (explicitEnv || "").trim().toLowerCase();

  const validProviders: SupportedAIProvider[] = [
    "gemini",
    "openai",
    "anthropic",
    "openai_compatible",
  ];

  if (explicit && validProviders.includes(explicit as SupportedAIProvider)) {
    return explicit as SupportedAIProvider;
  }

  if (baseUrl) {
    const lower = baseUrl.toLowerCase();
    if (lower.includes("api.anthropic.com") && !lower.includes("/openai")) {
      return "anthropic";
    }
    if (
      lower.includes("generativelanguage.googleapis.com") &&
      !lower.includes("/openai")
    ) {
      return "gemini";
    }
    return "openai_compatible";
  }

  return "openai_compatible";
}

function buildAdapter(config: AIProviderConfig): AIProvider {
  switch (config.provider) {
    case "gemini":
      return new GeminiAdapter(config);
    case "anthropic":
      return new AnthropicAdapter(config);
    case "openai":
    case "openai_compatible":
      return new OpenAIAdapter(config);
  }
}

function readSlotConfigFromEnv(
  prefix: "LLM_PRIMARY" | "LLM_FALLBACK",
  timeoutMs: number,
): AIProviderConfig | null {
  const apiKey =
    Deno.env.get(`${prefix}_API_KEY`)?.trim() ||
    (prefix === "LLM_PRIMARY" ? Deno.env.get("AI_API_KEY")?.trim() : undefined);

  if (!apiKey) {
    return null;
  }

  const baseUrl =
    Deno.env.get(`${prefix}_BASE_URL`)?.trim() ||
    (prefix === "LLM_PRIMARY"
      ? Deno.env.get("AI_BASE_URL")?.trim()
      : undefined) ||
    undefined;

  const explicitProvider =
    Deno.env.get(`${prefix}_PROVIDER`) ||
    (prefix === "LLM_PRIMARY" ? Deno.env.get("AI_PROVIDER") : undefined);

  const provider = inferProvider(explicitProvider, baseUrl);

  const model =
    Deno.env.get(`${prefix}_MODEL`)?.trim() ||
    (prefix === "LLM_PRIMARY" ? Deno.env.get("AI_MODEL")?.trim() : undefined) ||
    DEFAULT_MODELS[provider];

  return {
    provider,
    apiKey,
    model,
    baseUrl,
    timeoutMs,
  };
}

function readPresetConfig(
  presetId: string,
  timeoutMs: number,
): AIProviderConfig | null {
  const primary = readSlotConfigFromEnv("LLM_PRIMARY", timeoutMs);
  const fallback = readSlotConfigFromEnv("LLM_FALLBACK", timeoutMs);

  const findOpenRouterKey = () =>
    Deno.env.get("OPENROUTER_API_KEY")?.trim() ||
    (primary?.baseUrl?.toLowerCase().includes("openrouter.ai")
      ? primary.apiKey
      : undefined) ||
    (fallback?.baseUrl?.toLowerCase().includes("openrouter.ai")
      ? fallback.apiKey
      : undefined);

  const findGroqKey = () =>
    Deno.env.get("GROQ_API_KEY")?.trim() ||
    (primary?.baseUrl?.toLowerCase().includes("api.groq.com")
      ? primary.apiKey
      : undefined) ||
    (fallback?.baseUrl?.toLowerCase().includes("api.groq.com")
      ? fallback.apiKey
      : undefined);

  const findGeminiKey = () =>
    Deno.env.get("GEMINI_API_KEY")?.trim() ||
    (primary?.provider === "gemini" ? primary.apiKey : undefined) ||
    (fallback?.provider === "gemini" ? fallback.apiKey : undefined);

  switch (presetId) {
    case "gemini_free": {
      const apiKey = findGeminiKey();
      if (!apiKey) return null;
      return {
        provider: "gemini",
        apiKey,
        model: Deno.env.get("GEMINI_MODEL")?.trim() || "gemini-2.5-flash",
        baseUrl:
          Deno.env.get("GEMINI_BASE_URL")?.trim() ||
          "https://generativelanguage.googleapis.com/v1beta",
        timeoutMs,
      };
    }

    case "groq_free": {
      const apiKey = findGroqKey();
      if (!apiKey) return null;
      return {
        provider: "openai_compatible",
        apiKey,
        model:
          Deno.env.get("GROQ_MODEL")?.trim() || "llama-3.3-70b-versatile",
        baseUrl: "https://api.groq.com/openai/v1",
        timeoutMs,
      };
    }

    case "deepseek_free": {
      const deepseekKey = Deno.env.get("DEEPSEEK_API_KEY")?.trim();
      if (deepseekKey) {
        return {
          provider: "openai_compatible",
          apiKey: deepseekKey,
          model: Deno.env.get("DEEPSEEK_MODEL")?.trim() || "deepseek-chat",
          baseUrl: "https://api.deepseek.com/v1",
          timeoutMs,
        };
      }
      const openRouterKey = findOpenRouterKey();
      if (!openRouterKey) return null;
      return {
        provider: "openai_compatible",
        apiKey: openRouterKey,
        model:
          Deno.env.get("OPENROUTER_DEEPSEEK_MODEL")?.trim() ||
          "deepseek/deepseek-chat-v3-0324:free",
        baseUrl: "https://openrouter.ai/api/v1",
        timeoutMs,
      };
    }

    case "openrouter_free": {
      const openRouterKey = findOpenRouterKey();
      if (!openRouterKey) return null;
      return {
        provider: "openai_compatible",
        apiKey: openRouterKey,
        model:
          Deno.env.get("OPENROUTER_FREE_MODEL")?.trim() || "openrouter/free",
        baseUrl: "https://openrouter.ai/api/v1",
        timeoutMs,
      };
    }

    case "primary":
      return primary;

    case "fallback":
      return fallback;

    default:
      return null;
  }
}

export function listAvailableLlmProviders(): LlmProviderCatalogItem[] {
  const timeoutMs = getTimeoutMs();
  const primary = readSlotConfigFromEnv("LLM_PRIMARY", timeoutMs);
  const fallback = readSlotConfigFromEnv("LLM_FALLBACK", timeoutMs);
  const gemini = readPresetConfig("gemini_free", timeoutMs);
  const deepseek = readPresetConfig("deepseek_free", timeoutMs);
  const groq = readPresetConfig("groq_free", timeoutMs);
  const openrouter = readPresetConfig("openrouter_free", timeoutMs);

  return [
    {
      id: "default",
      label: "Padrão do Servidor (Automático)",
      description: "Usa a cadeia padrão configurada (Primária → Fallback → Rede OpenRouter).",
      model: primary?.model ?? gemini?.model ?? "automático",
      available: Boolean(primary || fallback || gemini || groq || openrouter),
    },
    {
      id: "gemini_free",
      label: "Gemini Free (Google)",
      description: "Excelente para leitura de PDFs longos, scraping de editais e extração estruturada.",
      model: gemini?.model ?? (Deno.env.get("GEMINI_MODEL")?.trim() || "gemini-2.5-flash"),
      available: Boolean(gemini),
    },
    {
      id: "deepseek_free",
      label: "DeepSeek Free",
      description: "Ótimo para geração de atividades, flashcards e raciocínio detalhado.",
      model:
        deepseek?.model ??
        (Deno.env.get("OPENROUTER_DEEPSEEK_MODEL")?.trim() ||
          "deepseek/deepseek-chat-v3-0324:free"),
      available: Boolean(deepseek),
    },
    {
      id: "groq_free",
      label: "Groq Free (Llama 3.3)",
      description: "Altíssima velocidade para geração de questões de múltipla escolha e revisões.",
      model:
        groq?.model ??
        (Deno.env.get("GROQ_MODEL")?.trim() || "llama-3.3-70b-versatile"),
      available: Boolean(groq),
    },
    {
      id: "openrouter_free",
      label: "OpenRouter Free",
      description: "Roteador gratuito resiliente com múltiplos modelos comunitários.",
      model:
        openrouter?.model ??
        (Deno.env.get("OPENROUTER_FREE_MODEL")?.trim() || "openrouter/free"),
      available: Boolean(openrouter),
    },
  ];
}

class ChainedAIProvider implements AIProvider {
  readonly name: string;

  constructor(private readonly providers: AIProvider[]) {
    this.name = providers.map((p) => p.name).join("->");
  }

  async generateText(req: AIGenerateRequest): Promise<string> {
    const errors: string[] = [];
    for (const provider of this.providers) {
      try {
        return await provider.generateText(req);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`[AI] Tentativa (${provider.name}) falhou: ${msg}`);
        errors.push(msg);
      }
    }
    throw new Error(`Todas as tentativas de LLM falharam: ${errors.join(" | ")}`);
  }

  async generateStructured<T>(req: AIStructuredRequest<T>): Promise<T> {
    const errors: string[] = [];
    for (const provider of this.providers) {
      try {
        return await provider.generateStructured(req);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(
          `[AI] Tentativa structured (${provider.name}) falhou: ${msg}`,
        );
        errors.push(msg);
      }
    }
    throw new Error(`Todas as tentativas de LLM falharam: ${errors.join(" | ")}`);
  }
}

export function createAIProviderForTask(
  preferredProviderId?: string,
): AIProvider {
  if (Deno.env.get("LLM_PRIMARY_BASE_URL")?.trim().toLowerCase() === "mock") {
    return new MockAIAdapter();
  }

  const timeoutMs = getTimeoutMs();

  const configs: AIProviderConfig[] = [];
  const seen = new Set<string>();

  const pushUnique = (cfg: AIProviderConfig | null) => {
    if (!cfg) return;
    const key = `${cfg.baseUrl ?? ""}|${cfg.model}|${cfg.apiKey.slice(0, 8)}`;
    if (!seen.has(key)) {
      seen.add(key);
      configs.push(cfg);
    }
  };

  // 1. Preferência explícita do usuário para esta função
  if (preferredProviderId && preferredProviderId !== "default") {
    pushUnique(readPresetConfig(preferredProviderId, timeoutMs));
  }

  // 2. Cadeia padrão de fallback resiliente
  const primary = readSlotConfigFromEnv("LLM_PRIMARY", timeoutMs);
  const fallback = readSlotConfigFromEnv("LLM_FALLBACK", timeoutMs);
  const gemini = readPresetConfig("gemini_free", timeoutMs);
  const groq = readPresetConfig("groq_free", timeoutMs);
  const openrouter = readPresetConfig("openrouter_free", timeoutMs);

  pushUnique(primary);
  pushUnique(fallback);
  pushUnique(gemini);
  pushUnique(groq);
  pushUnique(openrouter);

  // 3. Rede de segurança OpenRouter
  const openRouterSlot = [primary, fallback, openrouter].find((c) =>
    c?.baseUrl?.toLowerCase().includes("openrouter.ai"),
  );
  if (openRouterSlot) {
    for (const model of OPENROUTER_RESILIENT_FREE_MODELS) {
      pushUnique({
        ...openRouterSlot,
        model,
      });
    }
  }

  if (configs.length === 0) {
    throw new Error(
      "Configure ao menos uma chave de IA (GEMINI_API_KEY, LLM_PRIMARY_API_KEY, GROQ_API_KEY ou OPENROUTER_API_KEY) nos Secrets das Supabase Edge Functions.",
    );
  }

  const adapters = configs.map(buildAdapter);
  return adapters.length === 1 ? adapters[0] : new ChainedAIProvider(adapters);
}

export function createAIProviderFromEnv(): AIProvider {
  return createAIProviderForTask("default");
}
