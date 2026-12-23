import assert from "node:assert/strict";
import { test } from "node:test";
import { isRateLimited } from "../src/lib/rate-limit";

test("rate limiter allows a burst of 10 and blocks the 11th in a minute", () => {
  const ip = "203.0.113.10";
  const start = 1_000_000;
  for (let i = 0; i < 10; i += 1) {
    assert.equal(isRateLimited(ip, start + i * 1000), false);
  }
  assert.equal(isRateLimited(ip, start + 11_000), true);
  // A different client is unaffected, and the window slides open again.
  assert.equal(isRateLimited("203.0.113.11", start + 11_000), false);
  assert.equal(isRateLimited(ip, start + 61_000), false);
});
