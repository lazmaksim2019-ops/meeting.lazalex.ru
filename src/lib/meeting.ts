/**
 * Shared types and pure helpers for the meeting summary feature.
 * Everything here is framework-free so it can be unit-tested directly
 * and reused by both the browser form and the server route handler.
 */

export interface MeetingTask {
  title: string;
  /** Person responsible, or null when the meeting did not name one. */
  owner: string | null;
  /** Deadline exactly as discussed, or null when none was named. */
  deadline: string | null;
}

export interface MeetingResult {
  summary: string;
  tasks: MeetingTask[];
}

export const MAX_TEXT_LENGTH = 30_000;

export const EXAMPLE_TEXT =
  "Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму.";

export type InputValidation =
  | { ok: true; text: string }
  | { ok: false; error: string };

/**
 * Validates raw user input. Used in the browser before any request is sent
 * and again on the server, because client checks alone are not protection.
 */
export function validateMeetingText(value: unknown): InputValidation {
  if (typeof value !== "string" || value.trim().length === 0) {
    return {
      ok: false,
      error: "Вставьте текст встречи: поле пустое, обрабатывать пока нечего.",
    };
  }
  if (value.length > MAX_TEXT_LENGTH) {
    return {
      ok: false,
      error: `Текст слишком длинный: ${value.length.toLocaleString("ru-RU")} символов при лимите ${MAX_TEXT_LENGTH.toLocaleString("ru-RU")}. Сократите расшифровку и попробуйте снова.`,
    };
  }
  return { ok: true, text: value.trim() };
}

/**
 * Validates the parsed model answer before it reaches the user.
 * The model is asked for strict JSON, but its output is still untrusted:
 * a malformed answer must become a friendly error, not a broken page.
 */
export function parseMeetingResult(value: unknown): MeetingResult | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;

  if (
    typeof record.summary !== "string" ||
    record.summary.trim() === "" ||
    record.summary.length > 4000
  ) {
    return null;
  }
  if (!Array.isArray(record.tasks) || record.tasks.length > 50) return null;

  const tasks: MeetingTask[] = [];
  for (const item of record.tasks) {
    if (typeof item !== "object" || item === null) return null;
    const task = item as Record<string, unknown>;
    if (
      typeof task.title !== "string" ||
      task.title.trim() === "" ||
      task.title.length > 500
    ) {
      return null;
    }
    if (task.owner !== null && typeof task.owner !== "string") return null;
    if (task.deadline !== null && typeof task.deadline !== "string") return null;
    tasks.push({
      title: task.title.trim(),
      owner: typeof task.owner === "string" && task.owner.trim() ? task.owner.trim() : null,
      deadline:
        typeof task.deadline === "string" && task.deadline.trim()
          ? task.deadline.trim()
          : null,
    });
  }

  return { summary: record.summary.trim(), tasks };
}

/** JSON Schema sent to the model so its answer has a predictable shape. */
export const MEETING_RESULT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "tasks"],
  properties: {
    summary: { type: "string" },
    tasks: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "owner", "deadline"],
        properties: {
          title: { type: "string" },
          owner: { type: ["string", "null"] },
          deadline: { type: ["string", "null"] },
        },
      },
    },
  },
} as const;

/**
 * System prompt. The key rule from the brief: owners and deadlines are
 * reported only when they were actually named for that task. A date that
 * belongs to a release or an event must not leak into other tasks.
 */
export const SYSTEM_PROMPT = [
  "Ты обрабатываешь текстовую расшифровку рабочей встречи и возвращаешь только JSON без пояснений и без markdown-обёртки, строго такой формы: {\"summary\": \"...\", \"tasks\": [{\"title\": \"...\", \"owner\": \"имя или null\", \"deadline\": \"срок или null\"}]}.",
  "summary: краткое резюме встречи в 2-4 предложениях по-русски, только то, что реально обсуждали и решили. Пересказывай своими словами, не копируй исходный текст дословно, даже если он короткий, и не повторяй его предложения целиком.",
  "tasks: список конкретных задач, о которых договорились. Каждое согласованное действие это отдельная задача отдельным пунктом, формулировка с глаголом. Не пропускай действие только потому, что у него нет названного ответственного.",
  "Действие без ответственного, но с договорённостью или сроком, обязательно включай в tasks с owner null. Пример правила: договорились выпустить первую версию в пятницу, значит в tasks есть задача выпуска первой версии со сроком пятница и owner null, если ответственный за выпуск не назван.",
  "Перед ответом пройди текст по предложениям и проверь, что каждое согласованное действие попало в tasks ровно один раз, а отменённое и обсуждённое без решения не попало.",
  "owner: ответственный только если он прямо назван для этой задачи, иначе null. Не назначай ответственного по догадке.",
  "deadline: срок только если он прямо назван для этой задачи, иначе null. Срок относится только к тому действию, для которого назван, соседним задачам его не переноси. Дата выпуска является сроком задачи выпуска, но не сроком других задач.",
  "Отменённые задачи, идеи без решения и обсуждение без договорённости в tasks не включай.",
  "Если задач на встрече не обсуждали, верни пустой массив tasks.",
  "Ничего не выдумывай: имён, сроков и решений, которых не было в тексте, в ответе быть не должно.",
].join("\n");

/** Plain-text version of the result for the copy button. */
export function formatResultForCopy(result: MeetingResult): string {
  const lines = ["Резюме встречи", result.summary, "", "Задачи"];
  if (result.tasks.length === 0) {
    lines.push("Задач на встрече не обсуждали.");
  } else {
    for (const task of result.tasks) {
      const details = [
        task.owner ? `ответственный: ${task.owner}` : null,
        task.deadline ? `срок: ${task.deadline}` : null,
      ]
        .filter(Boolean)
        .join(", ");
      lines.push(details ? `- ${task.title} (${details})` : `- ${task.title}`);
    }
  }
  return lines.join("\n");
}
