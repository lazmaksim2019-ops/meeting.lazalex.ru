import {
  parseMeetingResult,
  validateMeetingText,
  type MeetingResult,
} from "./meeting";

export type SubmitOutcome =
  | { ok: true; result: MeetingResult }
  | { ok: false; error: string; kind: "validation" | "server" };

type FetchFn = typeof fetch;

/**
 * Sends the transcript to our own server route.
 * Empty input is rejected here, before fetch is ever called, so no
 * request leaves the browser for an empty form. The fetch function is
 * injectable, which lets tests prove that behaviour without a browser.
 */
export async function submitMeetingText(
  rawText: string,
  fetchFn: FetchFn = fetch,
): Promise<SubmitOutcome> {
  const validation = validateMeetingText(rawText);
  if (!validation.ok) {
    return { ok: false, error: validation.error, kind: "validation" };
  }

  let response: Response;
  try {
    response = await fetchFn("/api/summarize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: validation.text }),
    });
  } catch {
    return {
      ok: false,
      error: "Не удалось связаться с сервером. Проверьте соединение и повторите запрос.",
      kind: "server",
    };
  }

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof payload === "object" &&
      payload !== null &&
      typeof (payload as Record<string, unknown>).error === "string"
        ? ((payload as Record<string, unknown>).error as string)
        : "Сервер не смог обработать текст. Попробуйте ещё раз.";
    return { ok: false, error: message, kind: "server" };
  }

  const result = parseMeetingResult(payload);
  if (!result) {
    return {
      ok: false,
      error: "Сервер вернул неожиданный ответ. Попробуйте ещё раз.",
      kind: "server",
    };
  }
  return { ok: true, result };
}
