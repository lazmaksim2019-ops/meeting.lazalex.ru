/**
 * Model provider configuration from the server environment.
 *
 * Primary provider: OrcaRouter, fast free DeepSeek.
 * Fallback provider: AnyModel, same DeepSeek family on the owner's token
 * balance. It is used only when the primary fails, so a free-tier overload
 * never reaches the user. Both keys live only in server environment
 * variables, never in code or in the browser.
 */

export interface ModelProvider {
  name: string;
  apiKey: string;
  baseUrl: string;
  model: string;
  streaming: boolean;
  timeoutMs: number;
}

type Env = Record<string, string | undefined>;

export function buildProviders(env: Env): ModelProvider[] {
  const providers: ModelProvider[] = [];

  const primaryKey = env.MODEL_API_KEY ?? env.ORCAROUTER_API_KEY;
  if (primaryKey) {
    providers.push({
      name: "primary",
      apiKey: primaryKey,
      baseUrl: (env.MODEL_API_BASE_URL ?? "https://api.orcarouter.ai/v1").replace(
        /\/$/,
        "",
      ),
      model: env.MODEL_ID ?? "deepseek/deepseek-v4.1-flash-1214-free",
      // Some free providers answer only to streaming requests.
      // MODEL_STREAM=true collects the SSE stream server-side.
      streaming: env.MODEL_STREAM === "true",
      // The primary normally answers in a few seconds. A shorter timeout
      // leaves time for the fallback inside one user request.
      timeoutMs: 25_000,
    });
  }

  const fallbackKey = env.FALLBACK_MODEL_API_KEY;
  if (fallbackKey) {
    providers.push({
      name: "fallback",
      apiKey: fallbackKey,
      baseUrl: (
        env.FALLBACK_MODEL_API_BASE_URL ?? "https://anymodel.org/v1"
      ).replace(/\/$/, ""),
      model: env.FALLBACK_MODEL_ID ?? "ds/deepseek-v4.1-flash",
      streaming: env.FALLBACK_MODEL_STREAM === "true",
      // The fallback is slower, measured 8 to 23 seconds on short texts.
      timeoutMs: 60_000,
    });
  }

  return providers;
}
