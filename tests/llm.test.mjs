import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { askLlm, streamLlm, LlmError } from "../src/lib/llm.js";

const realFetch = globalThis.fetch;
const messages = [{ role: "user", content: "Hello" }];

afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.LLM_PROVIDER;
  delete process.env.LLM_API_KEY;
  delete process.env.LLM_MODEL;
});

function useGroq() {
  process.env.LLM_PROVIDER = "groq";
  process.env.LLM_API_KEY = "test-key";
}

function fakeFetch(response) {
  const calls = [];

  globalThis.fetch = async (url, options) => {
    calls.push({ url, options, body: JSON.parse(options.body) });
    return response;
  };

  return calls;
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

async function collect(stream) {
  const pieces = [];

  for await (const piece of stream) {
    pieces.push(piece);
  }

  return pieces;
}

test("uses the mock when no provider is set", async () => {
  const calls = fakeFetch(jsonResponse({}));
  const text = await askLlm({ messages, json: true });

  assert.equal(calls.length, 0);
  assert.equal(JSON.parse(text).questions.length, 7);
});

test("mock stream pieces add up to one text", async () => {
  const pieces = await collect(streamLlm({ messages }));

  assert.ok(pieces.length > 1);
  assert.ok(pieces.join("").includes("concrete example"));
});

test("groq gets the key, the model and a token limit", async () => {
  useGroq();
  const calls = fakeFetch(jsonResponse({ choices: [{ message: { content: "Hi" } }] }));

  const text = await askLlm({ messages, maxTokens: 300 });

  assert.equal(text, "Hi");
  assert.equal(calls[0].url, "https://api.groq.com/openai/v1/chat/completions");
  assert.equal(calls[0].options.headers.Authorization, "Bearer test-key");
  assert.equal(calls[0].body.model, "openai/gpt-oss-120b");
  assert.equal(calls[0].body.reasoning_effort, "low");
  assert.equal(calls[0].body.max_tokens, 300);
});

test("the token limit can not be raised above the hard cap", async () => {
  useGroq();
  const calls = fakeFetch(jsonResponse({ choices: [{ message: { content: "Hi" } }] }));

  await askLlm({ messages, maxTokens: 100000 });

  assert.equal(calls[0].body.max_tokens, 1500);
});

test("json mode asks the provider for a JSON object", async () => {
  useGroq();
  const calls = fakeFetch(jsonResponse({ choices: [{ message: { content: "{}" } }] }));

  await askLlm({ messages, json: true });

  assert.deepEqual(calls[0].body.response_format, { type: "json_object" });
});

test("LLM_MODEL replaces the default model", async () => {
  useGroq();
  process.env.LLM_MODEL = "openai/gpt-oss-20b";
  const calls = fakeFetch(jsonResponse({ choices: [{ message: { content: "Hi" } }] }));

  await askLlm({ messages });

  assert.equal(calls[0].body.model, "openai/gpt-oss-20b");
});

test("a missing key stops before any request", async () => {
  process.env.LLM_PROVIDER = "groq";
  const calls = fakeFetch(jsonResponse({}));

  await assert.rejects(askLlm({ messages }), { name: "LlmError", code: "unavailable" });
  assert.equal(calls.length, 0);
});

test("an unknown provider is an error", async () => {
  process.env.LLM_PROVIDER = "other";

  await assert.rejects(askLlm({ messages }), { code: "unavailable" });
});

test("status 429 becomes rate_limited", async () => {
  useGroq();
  fakeFetch(jsonResponse({ error: "too many" }, 429));

  await assert.rejects(askLlm({ messages }), { code: "rate_limited" });
});

test("other provider errors become unavailable", async () => {
  useGroq();
  fakeFetch(jsonResponse({ error: "oops" }, 500));

  await assert.rejects(askLlm({ messages }), { code: "unavailable" });
});

test("a network failure becomes unavailable", async () => {
  useGroq();
  globalThis.fetch = async () => {
    throw new TypeError("fetch failed");
  };

  await assert.rejects(askLlm({ messages }), (error) => {
    assert.ok(error instanceof LlmError);
    assert.equal(error.code, "unavailable");
    return true;
  });
});

test("an empty answer becomes bad_response", async () => {
  useGroq();
  fakeFetch(jsonResponse({ choices: [{ message: { content: "  " } }] }));

  await assert.rejects(askLlm({ messages }), { code: "bad_response" });
});

test("streaming joins the pieces, even when a line is cut in half", async () => {
  useGroq();

  const line = (text) => `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`;
  const first = line("Hel");
  const second = line("lo");
  const text = `${first}${second}data: [DONE]\n\n`;
  const cut = first.length + 10;
  const encoder = new TextEncoder();

  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(text.slice(0, cut)));
      controller.enqueue(encoder.encode(text.slice(cut)));
      controller.close();
    },
  });

  const calls = fakeFetch(new Response(body));
  const pieces = await collect(streamLlm({ messages }));

  assert.deepEqual(pieces, ["Hel", "lo"]);
  assert.equal(calls[0].body.stream, true);
});

test("a model that does not think gets no reasoning setting", async () => {
  useGroq();
  process.env.LLM_MODEL = "some/other-model";
  const calls = fakeFetch(jsonResponse({ choices: [{ message: { content: "Hi" } }] }));

  await askLlm({ messages });

  assert.equal("reasoning_effort" in calls[0].body, false);
});
