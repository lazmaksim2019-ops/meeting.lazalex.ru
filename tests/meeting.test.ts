import assert from "node:assert/strict";
import { test } from "node:test";
import {
  MAX_TEXT_LENGTH,
  formatResultForCopy,
  parseMeetingResult,
  validateMeetingText,
} from "../src/lib/meeting";
import { submitMeetingText } from "../src/lib/client";

test("empty and whitespace-only input is rejected with a clear message", () => {
  for (const value of ["", "   ", "\n\t  \n", undefined, null, 42]) {
    const result = validateMeetingText(value);
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /Вставьте текст встречи/);
  }
});

test("text over the limit is rejected, text at the limit passes", () => {
  assert.equal(validateMeetingText("а".repeat(MAX_TEXT_LENGTH)).ok, true);
  const over = validateMeetingText("а".repeat(MAX_TEXT_LENGTH + 1));
  assert.equal(over.ok, false);
  if (!over.ok) assert.match(over.error, /слишком длинный/);
});

test("empty input never reaches fetch, so no request leaves the browser", async () => {
  let fetchCalls = 0;
  const spyFetch = (async () => {
    fetchCalls += 1;
    throw new Error("fetch must not be called for empty input");
  }) as typeof fetch;

  for (const value of ["", "   \n\t"]) {
    const outcome = await submitMeetingText(value, spyFetch);
    assert.equal(outcome.ok, false);
  }
  assert.equal(fetchCalls, 0);
});

test("provider example: Friday is the release date, not a task deadline", () => {
  const result = parseMeetingResult({
    summary: "Команда договорилась выпустить первую версию в пятницу.",
    tasks: [
      { title: "Выпустить первую версию", owner: null, deadline: "пятница" },
      { title: "Подготовить макет", owner: "Аня", deadline: null },
      { title: "Проверить форму", owner: "Борис", deadline: null },
    ],
  });
  assert.ok(result);
  assert.equal(result.tasks[1].deadline, null);
  assert.equal(result.tasks[2].deadline, null);
  assert.equal(result.tasks[1].owner, "Аня");
});

test("malformed model answers are rejected instead of rendered", () => {
  const bad: unknown[] = [
    null,
    "text",
    {},
    { summary: "", tasks: [] },
    { summary: "Итог", tasks: "нет" },
    { summary: "Итог", tasks: [{ title: "", owner: null, deadline: null }] },
    { summary: "Итог", tasks: [{ title: "Задача", owner: 7, deadline: null }] },
    { summary: "Итог", tasks: [{ title: "Задача" }] },
  ];
  for (const value of bad) assert.equal(parseMeetingResult(value), null);
});

test("empty owner and deadline strings become null", () => {
  const result = parseMeetingResult({
    summary: "Итог",
    tasks: [{ title: "Задача", owner: "  ", deadline: "" }],
  });
  assert.deepEqual(result?.tasks, [
    { title: "Задача", owner: null, deadline: null },
  ]);
});

test("server error becomes a friendly message and keeps the outcome retryable", async () => {
  const failingFetch = (async () =>
    new Response(
      JSON.stringify({
        error: "Модель не смогла обработать текст. Ваш текст сохранён, повторите запрос.",
      }),
      { status: 502, headers: { "Content-Type": "application/json" } },
    )) as typeof fetch;

  const outcome = await submitMeetingText("Договорились о запуске.", failingFetch);
  assert.equal(outcome.ok, false);
  if (!outcome.ok) assert.match(outcome.error, /повторите запрос/);
});

test("network failure becomes a friendly message", async () => {
  const brokenFetch = (async () => {
    throw new TypeError("fetch failed");
  }) as typeof fetch;
  const outcome = await submitMeetingText("Текст встречи.", brokenFetch);
  assert.equal(outcome.ok, false);
  if (!outcome.ok) assert.match(outcome.error, /Не удалось связаться с сервером/);
});

test("copy format includes owner and deadline only when present", () => {
  const text = formatResultForCopy({
    summary: "Итог встречи.",
    tasks: [
      { title: "Подготовить макет", owner: "Аня", deadline: null },
      { title: "Выпустить версию", owner: null, deadline: "пятница" },
      { title: "Проверить форму", owner: null, deadline: null },
    ],
  });
  assert.match(text, /Подготовить макет \(ответственный: Аня\)/);
  assert.match(text, /Выпустить версию \(срок: пятница\)/);
  assert.match(text, /- Проверить форму$/m);
});

test("copy format states plainly when there were no tasks", () => {
  const text = formatResultForCopy({ summary: "Поговорили.", tasks: [] });
  assert.match(text, /Задач на встрече не обсуждали\./);
});
