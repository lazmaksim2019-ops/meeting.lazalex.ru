import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { SYSTEM_PROMPT } from "../src/lib/meeting";

test("prompt keeps agreed actions without an owner as tasks", () => {
  assert.match(SYSTEM_PROMPT, /Каждое согласованное действие это отдельная задача/);
  assert.match(SYSTEM_PROMPT, /выпустить первую версию в пятницу/);
  assert.match(SYSTEM_PROMPT, /owner null/);
  assert.match(SYSTEM_PROMPT, /соседним задачам его не переноси/);
  assert.match(SYSTEM_PROMPT, /не копируй исходный текст дословно/);
  assert.match(SYSTEM_PROMPT, /Отменённые задачи/);
});

test("model request uses temperature 0 for stability", () => {
  const route = readFileSync(
    new URL("../src/app/api/summarize/route.ts", import.meta.url),
    "utf8",
  );
  assert.match(route, /temperature: 0/);
});
