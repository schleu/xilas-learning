import { AnthropicAdapter } from "./anthropic.adapter.ts";
import { ChainedAIProvider } from "./chained.provider.ts";
import { GeminiAdapter } from "./gemini.adapter.ts";
import { MockAIAdapter } from "./mock.adapter.ts";
import { OpenAIAdapter } from "./openai.adapter.ts";
import {
  getTimeoutMs,
  listAvailableLlmProviders,
  OPENROUTER_RESILIENT_FREE_MODELS,
  readPresetConfig,
  readSlotConfigFromEnv,
  type LlmProviderCatalogItem,
} from "./presets.ts";
import type { AIProvider, AIProviderConfig } from "./types.ts";

export { listAvailableLlmProviders, type LlmProviderCatalogItem };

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

  if (preferredProviderId && preferredProviderId !== "default") {
    pushUnique(readPresetConfig(preferredProviderId, timeoutMs));
  }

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

  const openRouterSlot = [primary, fallback, openrouter].find((c) =>
    c?.baseUrl?.toLowerCase().includes("openrouter.ai"),
  );
  if (openRouterSlot) {
    for (const model of OPENROUTER_RESILIENT_FREE_MODELS) {
      pushUnique({ ...openRouterSlot, model });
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
