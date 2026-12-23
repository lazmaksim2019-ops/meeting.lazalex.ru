import assert from "node:assert/strict";
import { test } from "node:test";
import { buildProviders } from "../src/lib/providers";

test("primary only when no fallback key is set", () => {
  const providers = buildProviders({ MODEL_API_KEY: "k1" });
  assert.equal(providers.length, 1);
  assert.equal(providers[0].name, "primary");
  assert.equal(providers[0].baseUrl, "https://api.orcarouter.ai/v1");
  assert.equal(providers[0].model, "deepseek/deepseek-v4.1-flash-1214-free");
});

test("fallback AnyModel is added after the primary", () => {
  const providers = buildProviders({
    MODEL_API_KEY: "k1",
    FALLBACK_MODEL_API_KEY: "k2",
  });
  assert.equal(providers.length, 2);
  assert.equal(providers[1].name, "fallback");
  assert.equal(providers[1].baseUrl, "https://anymodel.org/v1");
  assert.equal(providers[1].model, "ds/deepseek-v4.1-flash");
  assert.ok(providers[1].timeoutMs > providers[0].timeoutMs);
});

test("no keys means no providers", () => {
  assert.deepEqual(buildProviders({}), []);
});

test("fallback alone works without a primary key", () => {
  const providers = buildProviders({ FALLBACK_MODEL_API_KEY: "k2" });
  assert.equal(providers.length, 1);
  assert.equal(providers[0].name, "fallback");
});
