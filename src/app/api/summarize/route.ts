import { NextResponse } from "next/server";
import {
  MEETING_RESULT_SCHEMA,
  SYSTEM_PROMPT,
  parseMeetingResult,
  validateMeetingText,
} from "@/lib/meeting";
import { isRateLimited } from "@/lib/rate-limit";
import { collectStreamContent, extractChatContent } from "@/lib/model-response";
import { buildProviders, type ModelProvider } from "@/lib/providers";
import type { MeetingResult } from "@/lib/meeting";

/**
 * POST /api/summarize
 * Body: { "text": "<meeting transcript>" }
 * Returns the validated { summary, tasks } object, or { error } in Russian.
 *
 * The model API key lives only in the server environment. The browser
 * never sees it and never talks to the model provider directly.
 */


function errorResponse(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function clientIp(request: Request): string {
  // Behind nginx, X-Forwarded-For is a chain the client can prepend to,
  // so only the last entry, appended by our own nginx, is trustworthy.
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((part) => part.trim());
    return parts[parts.length - 1] || "unknown";
  }
  return request.headers.get("x-real-ip") ?? "unknown";
}

export async function POST(request: Request) {
  if (isRateLimited(clientIp(request))) {
    return errorResponse(
      "Слишком много запросов подряд. Подождите минуту и попробуйте снова.",
      429,
    );
  }

  // Only JSON from our own page: this also forces a CORS preflight for
  // cross-site callers, so other sites cannot burn the model quota.
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) {
    return errorResponse("Неподдерживаемый формат запроса.", 415);
  }

  // Reject oversized bodies before parsing: 30k characters of Russian
  // text in JSON stay well under 256 KB.
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 256 * 1024) {
    return errorResponse(
      "Текст слишком длинный. Сократите расшифровку и попробуйте снова.",
      413,
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Не удалось прочитать запрос. Попробуйте ещё раз.", 400);
  }

  const text =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>).text
      : undefined;
  const validation = validateMeetingText(text);
  if (!validation.ok) {
    return errorResponse(validation.error, 400);
  }

  const providers = buildProviders(process.env);
  if (providers.length === 0) {
    console.error("No model API key is set on the server");
    return errorResponse(
      "Сервис временно недоступен. Попробуйте позже.",
      503,
    );
  }

  // Primary first, fallback on any failure: overload, network, timeout or
  // an answer that fails validation. The user sees an error only when
  // every configured provider has failed.
  let lastStatus = 0;
  for (const provider of providers) {
    const attempt = await tryProvider(provider, validation.text);
    if (attempt.ok) {
      return NextResponse.json(attempt.result);
    }
    lastStatus = attempt.status;
    console.error(
      "Model provider failed:",
      provider.name,
      attempt.status || attempt.reason,
    );
  }

  return errorResponse(
    lastStatus === 429
      ? "Модель сейчас перегружена запросами. Подождите немного и повторите."
      : "Модель не смогла обработать текст. Ваш текст сохранён, повторите запрос.",
    502,
  );
}

type Attempt =
  | { ok: true; result: MeetingResult }
  | { ok: false; status: number; reason: string };

async function tryProvider(
  provider: ModelProvider,
  text: string,
): Promise<Attempt> {
  let providerResponse: Response;
  try {
    providerResponse = await fetch(`${provider.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${provider.apiKey}`,
      },
      body: JSON.stringify({
        model: provider.model,
        temperature: 0,
        reasoning_effort: "low",
        max_tokens: 2000,
        stream: provider.streaming,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: text },
        ],
        ...(provider.streaming
          ? {}
          : {
              response_format: {
                type: "json_schema",
                json_schema: {
                  name: "meeting_result",
                  strict: true,
                  schema: MEETING_RESULT_SCHEMA,
                },
              },
            }),
      }),
      signal: AbortSignal.timeout(provider.timeoutMs),
    });
  } catch (error) {
    const timedOut =
      error instanceof Error && error.name === "TimeoutError";
    return { ok: false, status: 0, reason: timedOut ? "timeout" : "network" };
  }

  if (!providerResponse.ok) {
    return { ok: false, status: providerResponse.status, reason: "http" };
  }

  const content = provider.streaming
    ? collectStreamContent(await providerResponse.text().catch(() => ""))
    : extractChatContent(await providerResponse.json().catch(() => null));

  let parsed: unknown = null;
  if (content) {
    try {
      parsed = JSON.parse(content);
    } catch {
      parsed = null;
    }
  }

  const result = parseMeetingResult(parsed);
  if (!result) {
    return { ok: false, status: 0, reason: "invalid-answer" };
  }

  return { ok: true, result };
}
