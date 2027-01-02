import type { AIProviderConfig, SupportedAIProvider } from "./types.ts";

export const DEFAULT_MODELS: Record<SupportedAIProvider, string> = {
  gemini: "gemini-2.5-flash",
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-haiku-latest",
  openai_compatible: "gpt-4o-mini",
};

export const OPENROUTER_HEADERS: Record<string, string> = {
  "HTTP-Referer": "https://xilas-learning.app",
  "X-Title": "xilas-learning",
};

export const OPENROUTER_RESILIENT_FREE_MODELS = [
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

export function getTimeoutMs(): number {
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
  const valid: SupportedAIProvider[] = [
    "gemini",
    "openai",
    "anthropic",
    "openai_compatible",
  ];
  if (explicit && valid.includes(explicit as SupportedAIProvider)) {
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
  }
  return "openai_compatible";
}

function decorateOpenRouter(config: AIProviderConfig): AIProviderConfig {
  if (!config.baseUrl?.toLowerCase().includes("openrouter.ai")) {
    return config;
  }
  return {
    ...config,
    extraHeaders: { ...OPENROUTER_HEADERS, ...(config.extraHeaders ?? {}) },
    supportsJsonObjectFormat: false,
  };
}

export function readSlotConfigFromEnv(
  prefix: "LLM_PRIMARY" | "LLM_FALLBACK",
  timeoutMs: number,
): AIProviderConfig | null {
  const apiKey =
    Deno.env.get(`${prefix}_API_KEY`)?.trim() ||
    (prefix === "LLM_PRIMARY" ? Deno.env.get("AI_API_KEY")?.trim() : undefined);
  if (!apiKey) return null;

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

  return decorateOpenRouter({
    provider,
    apiKey,
    model,
    baseUrl,
    timeoutMs,
  });
}

interface PresetDescriptor {
  id: string;
  label: string;
  description: string;
  fallbackModel: () => string;
  resolve: (timeoutMs: number) => AIProviderConfig | null;
}

const findKeyByHost = (
  envKey: string,
  hostFragment: string,
  timeoutMs: number,
): string | undefined => {
  const direct = Deno.env.get(envKey)?.trim();
  if (direct) return direct;
  const primary = readSlotConfigFromEnv("LLM_PRIMARY", timeoutMs);
  if (primary?.baseUrl?.toLowerCase().includes(hostFragment)) {
    return primary.apiKey;
  }
  const fallback = readSlotConfigFromEnv("LLM_FALLBACK", timeoutMs);
  if (fallback?.baseUrl?.toLowerCase().includes(hostFragment)) {
    return fallback.apiKey;
  }
  return undefined;
};

const PRESET_REGISTRY: readonly PresetDescriptor[] = [
  {
    id: "gemini_free",
    label: "Gemini Free (Google)",
    description: "Excelente para leitura de textos longos e avaliação estruturada.",
    fallbackModel: () => Deno.env.get("GEMINI_MODEL")?.trim() || "gemini-2.5-flash",
    resolve: (timeoutMs) => {
      const primary = readSlotConfigFromEnv("LLM_PRIMARY", timeoutMs);
      const fallback = readSlotConfigFromEnv("LLM_FALLBACK", timeoutMs);
      const apiKey =
        Deno.env.get("GEMINI_API_KEY")?.trim() ||
        (primary?.provider === "gemini" ? primary.apiKey : undefined) ||
        (fallback?.provider === "gemini" ? fallback.apiKey : undefined);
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
    },
  },
  {
    id: "deepseek_free",
    label: "DeepSeek Free",
    description: "Ótimo para raciocínio detalhado e feedback discursivo.",
    fallbackModel: () =>
      Deno.env.get("OPENROUTER_DEEPSEEK_MODEL")?.trim() ||
      "deepseek/deepseek-chat-v3-0324:free",
    resolve: (timeoutMs) => {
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
      const openRouterKey = findKeyByHost(
        "OPENROUTER_API_KEY",
        "openrouter.ai",
        timeoutMs,
      );
      if (!openRouterKey) return null;
      return decorateOpenRouter({
        provider: "openai_compatible",
        apiKey: openRouterKey,
        model:
          Deno.env.get("OPENROUTER_DEEPSEEK_MODEL")?.trim() ||
          "deepseek/deepseek-chat-v3-0324:free",
        baseUrl: "https://openrouter.ai/api/v1",
        timeoutMs,
      });
    },
  },
  {
    id: "groq_free",
    label: "Groq Free (Llama 3.3)",
    description: "Altíssima velocidade para avaliação objetiva e rápida.",
    fallbackModel: () =>
      Deno.env.get("GROQ_MODEL")?.trim() || "llama-3.3-70b-versatile",
    resolve: (timeoutMs) => {
      const apiKey = findKeyByHost("GROQ_API_KEY", "api.groq.com", timeoutMs);
      if (!apiKey) return null;
      return {
        provider: "openai_compatible",
        apiKey,
        model: Deno.env.get("GROQ_MODEL")?.trim() || "llama-3.3-70b-versatile",
        baseUrl: "https://api.groq.com/openai/v1",
        timeoutMs,
      };
    },
  },
  {
    id: "openrouter_free",
    label: "OpenRouter Free",
    description: "Roteador gratuito resiliente com múltiplos modelos comunitários.",
    fallbackModel: () =>
      Deno.env.get("OPENROUTER_FREE_MODEL")?.trim() || "openrouter/free",
    resolve: (timeoutMs) => {
      const apiKey = findKeyByHost(
        "OPENROUTER_API_KEY",
        "openrouter.ai",
        timeoutMs,
      );
      if (!apiKey) return null;
      return decorateOpenRouter({
        provider: "openai_compatible",
        apiKey,
        model:
          Deno.env.get("OPENROUTER_FREE_MODEL")?.trim() || "openrouter/free",
        baseUrl: "https://openrouter.ai/api/v1",
        timeoutMs,
      });
    },
  },
];

export function readPresetConfig(
  presetId: string,
  timeoutMs: number,
): AIProviderConfig | null {
  if (presetId === "primary") return readSlotConfigFromEnv("LLM_PRIMARY", timeoutMs);
  if (presetId === "fallback") return readSlotConfigFromEnv("LLM_FALLBACK", timeoutMs);
  const preset = PRESET_REGISTRY.find((p) => p.id === presetId);
  return preset ? preset.resolve(timeoutMs) : null;
}

export function listAvailableLlmProviders(): LlmProviderCatalogItem[] {
  const timeoutMs = getTimeoutMs();
  const primary = readSlotConfigFromEnv("LLM_PRIMARY", timeoutMs);
  const fallback = readSlotConfigFromEnv("LLM_FALLBACK", timeoutMs);

  const items: LlmProviderCatalogItem[] = PRESET_REGISTRY.map((preset) => {
    const resolved = preset.resolve(timeoutMs);
    return {
      id: preset.id,
      label: preset.label,
      description: preset.description,
      model: resolved?.model ?? preset.fallbackModel(),
      available: Boolean(resolved),
    };
  });

  return [
    {
      id: "default",
      label: "Padrão do Servidor (Automático)",
      description:
        "Usa a cadeia padrão configurada (Primária → Fallback → Rede OpenRouter).",
      model: primary?.model ?? items.find((i) => i.available)?.model ?? "automático",
      available: Boolean(primary || fallback || items.some((i) => i.available)),
    },
    ...items,
  ];
}
