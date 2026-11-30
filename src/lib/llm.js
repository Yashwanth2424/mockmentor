const PROVIDERS = {
  groq: {
    url: "https://api.groq.com/openai/v1/chat/completions",
    model: "openai/gpt-oss-120b",
  },
  ollama: {
    url: "http://localhost:11434/v1/chat/completions",
    model: "llama3.2:3b",
  },
};

// Hard upper limit, whatever the caller asks for.
const MAX_TOKENS_LIMIT = 1500;
const DEFAULT_MAX_TOKENS = 500;
const TIMEOUT_MS = 30000;

export class LlmError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "LlmError";
    this.code = code;
  }
}

// Without LLM_PROVIDER we use the mock, so nothing can call a paid API by accident.
function providerName() {
  return process.env.LLM_PROVIDER || "mock";
}

// The gpt-oss models think before they answer, and that thinking counts as tokens.
// A low effort keeps enough room in max_tokens for the real answer.
function modelOptions(model) {
  return model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {};
}

function limitTokens(maxTokens) {
  return Math.min(maxTokens || DEFAULT_MAX_TOKENS, MAX_TOKENS_LIMIT);
}

async function sendRequest(body) {
  const name = providerName();
  const config = PROVIDERS[name];

  if (!config) {
    throw new LlmError("unavailable", `Unknown LLM_PROVIDER: ${name}`);
  }

  const key = process.env.LLM_API_KEY;

  if (name === "groq" && !key) {
    throw new LlmError("unavailable", "LLM_API_KEY is missing");
  }

  const model = process.env.LLM_MODEL || config.model;
  let res;

  try {
    res = await fetch(config.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(key ? { Authorization: `Bearer ${key}` } : {}),
      },
      body: JSON.stringify({ model, ...(name === "groq" ? modelOptions(model) : {}), ...body }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new LlmError("unavailable", "Could not reach the AI provider");
  }

  if (res.status === 429) {
    throw new LlmError("rate_limited", "The AI provider is busy or the free limit is used up");
  }

  if (!res.ok) {
    throw new LlmError("unavailable", `The AI provider answered with status ${res.status}`);
  }

  return res;
}

const MOCK_QUESTIONS = [
  "Tell me about yourself and why this topic interests you.",
  "Explain a concept from this topic as if I were a beginner.",
  "Describe a problem you solved and how you approached it.",
  "What was the hardest mistake you made, and what did you learn?",
  "How would you test your own work before showing it to others?",
  "Tell me about a time you worked with other people.",
  "Where do you want to improve in the next six months?",
];

function mockAnswer(json) {
  if (json) {
    return JSON.stringify({ questions: MOCK_QUESTIONS });
  }

  return "Mock summary: you gave clear answers. Next time, add one concrete example to each answer.";
}

const MOCK_FEEDBACK = [
  "Good start. ",
  "Your answer was clear, ",
  "but it would be stronger ",
  "with one concrete example.",
];

// Pass json: true only when the messages also ask for JSON, Groq rejects the request otherwise.
export async function askLlm({ messages, json = false, maxTokens }) {
  if (providerName() === "mock") {
    return mockAnswer(json);
  }

  const res = await sendRequest({
    messages,
    max_tokens: limitTokens(maxTokens),
    ...(json ? { response_format: { type: "json_object" } } : {}),
  });

  const data = await res.json().catch(() => null);
  const text = data?.choices?.[0]?.message?.content;

  if (typeof text !== "string" || !text.trim()) {
    throw new LlmError("bad_response", "The AI provider sent an empty answer");
  }

  return text;
}

// Yields the answer piece by piece, so the caller can show it while it arrives.
export async function* streamLlm({ messages, maxTokens }) {
  if (providerName() === "mock") {
    for (const piece of MOCK_FEEDBACK) {
      yield piece;
    }

    return;
  }

  const res = await sendRequest({
    messages,
    max_tokens: limitTokens(maxTokens),
    stream: true,
  });

  if (!res.body) {
    throw new LlmError("bad_response", "The AI provider sent no data");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();

    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true });

    // A chunk can end in the middle of a line, so keep the unfinished part for the next round.
    const lines = buffer.split("\n");
    buffer = lines.pop();

    for (const line of lines) {
      if (!line.startsWith("data:")) {
        continue;
      }

      const data = line.slice(5).trim();

      if (data === "[DONE]") {
        return;
      }

      let piece;

      try {
        piece = JSON.parse(data).choices?.[0]?.delta?.content;
      } catch {
        throw new LlmError("bad_response", "The AI provider sent data we could not read");
      }

      if (piece) {
        yield piece;
      }
    }
  }
}
