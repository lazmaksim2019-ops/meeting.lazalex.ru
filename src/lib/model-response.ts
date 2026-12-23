/**
 * Extracts the assistant text from a model provider response.
 * Two shapes are supported because free providers differ:
 * OrcaRouter answers with a plain JSON body, Openference answers
 * only to streaming requests (Server-Sent Events). The route handler
 * picks the shape from the MODEL_STREAM environment setting, so
 * switching providers is configuration, not a code change.
 */

/** Content from a regular (non-streaming) chat completion body. */
export function extractChatContent(payload: unknown): string | null {
  if (typeof payload !== "object" || payload === null) return null;
  const content = (
    payload as { choices?: { message?: { content?: unknown } }[] }
  ).choices?.[0]?.message?.content;
  return typeof content === "string" ? content : null;
}

/**
 * Collects assistant text from an SSE stream body:
 * lines like `data: {"choices":[{"delta":{"content":"..."}}]}`
 * terminated by `data: [DONE]`. Malformed lines are skipped, the
 * collected text is validated later like any other model answer.
 */
export function collectStreamContent(sseText: string): string {
  let collected = "";
  for (const line of sseText.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) continue;
    const data = trimmed.slice("data:".length).trim();
    if (data === "" || data === "[DONE]") continue;
    try {
      const chunk = JSON.parse(data) as {
        choices?: { delta?: { content?: unknown } }[];
      };
      const piece = chunk.choices?.[0]?.delta?.content;
      if (typeof piece === "string") collected += piece;
    } catch {
      // A broken chunk must not lose the rest of the answer.
      continue;
    }
  }
  return collected;
}
