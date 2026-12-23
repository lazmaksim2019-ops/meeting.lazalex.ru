import assert from "node:assert/strict";
import { test } from "node:test";
import {
  collectStreamContent,
  extractChatContent,
} from "../src/lib/model-response";
import { parseMeetingResult } from "../src/lib/meeting";

test("non-streaming content is extracted from chat completion body", () => {
  const payload = {
    choices: [{ message: { content: '{"summary":"Итог","tasks":[]}' } }],
  };
  assert.equal(extractChatContent(payload), '{"summary":"Итог","tasks":[]}');
  assert.equal(extractChatContent({}), null);
  assert.equal(extractChatContent(null), null);
});

test("streaming SSE chunks are assembled into the full JSON text", () => {
  const json =
    '{"summary":"Команда договорилась выпустить первую версию в пятницу.","tasks":[{"title":"Подготовить макет","owner":"Аня","deadline":null}]}';
  const third = Math.ceil(json.length / 3);
  const parts = [json.slice(0, third), json.slice(third, third * 2), json.slice(third * 2)];
  const sse = [
    ...parts.map(
      (part) =>
        `data: ${JSON.stringify({ choices: [{ delta: { content: part } }] })}`,
    ),
    "data: [DONE]",
    "",
  ].join("\n");

  const collected = collectStreamContent(sse);
  assert.equal(collected, json);
  const result = parseMeetingResult(JSON.parse(collected));
  assert.equal(result?.tasks[0].owner, "Аня");
  assert.equal(result?.tasks[0].deadline, null);
});

test("broken SSE lines do not lose the rest of the answer", () => {
  const sse = [
    "data: {broken json",
    ": keep-alive comment",
    'data: {"choices":[{"delta":{"content":"{\\"summary\\":\\"Итог\\",\\"tasks\\":[]}"}}]}',
    "data: [DONE]",
  ].join("\n");
  assert.equal(
    collectStreamContent(sse),
    '{"summary":"Итог","tasks":[]}',
  );
});
