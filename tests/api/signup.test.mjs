import { test } from "node:test";
import assert from "node:assert/strict";
import { API_URL, api } from "./helpers.mjs";

test("two signups with the same email at once: one 201, one 400", async () => {
  const email = `test.same.${Date.now()}@example.com`;
  const body = { name: "Same Email", email, password: "test12345" };

  const results = await Promise.all([
    api("/api/auth/signup", { method: "POST", body }),
    api("/api/auth/signup", { method: "POST", body }),
  ]);

  assert.deepEqual(results.map((r) => r.status).sort(), [201, 400]);
});

test("broken JSON gives 400, not 500", async () => {
  const res = await fetch(`${API_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{not json",
  });

  assert.equal(res.status, 400);
});
