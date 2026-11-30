import { test } from "node:test";
import assert from "node:assert/strict";
import { API_URL, api, login, loginAsMentor, newStudent } from "./helpers.mjs";

function start(cookie, topic = "React") {
  return api("/api/practice/start", { method: "POST", cookie, body: { topic } });
}

test("a student starts a session and gets 7 questions", async () => {
  const student = await newStudent("Practice Student");
  const res = await start(student);

  assert.equal(res.status, 201);
  assert.equal(res.json.data.questions.length, 7);
  assert.equal(res.json.data.topic, "React");
});

test("the same student can start only one session per day", async () => {
  const student = await newStudent("Practice Twice");

  assert.equal((await start(student)).status, 201);
  assert.equal((await start(student)).status, 409);
});

test("two starts at the same time create only one session", async () => {
  const student = await newStudent("Practice Race");
  const results = await Promise.all([start(student), start(student)]);

  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
});

test("the demo student cannot use AI practice", async () => {
  const demo = await login("yashwanth.student@example.com", "123456");

  assert.equal((await start(demo)).status, 403);
});

test("a mentor cannot start a practice session", async () => {
  const mentor = await loginAsMentor();

  assert.equal((await start(mentor)).status, 403);
});

test("starting without a login gives 401", async () => {
  assert.equal((await start(undefined)).status, 401);
});

test("a too short topic gives 400 and does not use up the day", async () => {
  const student = await newStudent("Practice Short");

  assert.equal((await start(student, "a")).status, 400);
  assert.equal((await start(student)).status, 201);
});

async function answer(cookie, sessionId, position, text = "My answer") {
  const res = await fetch(`${API_URL}/api/practice/answer`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ sessionId, position, answer: text }),
  });

  return { status: res.status, text: await res.text() };
}

function finish(cookie, sessionId) {
  return api("/api/practice/finish", { method: "POST", cookie, body: { sessionId } });
}

async function startedSession(name) {
  const student = await newStudent(name);
  const res = await start(student);

  return { student, id: res.json.data.id, count: res.json.data.questions.length };
}

test("a student answers all questions and gets a summary", async () => {
  const { student, id, count } = await startedSession("Practice Full Flow");

  for (let position = 0; position < count; position++) {
    const res = await answer(student, id, position);

    assert.equal(res.status, 200);
    assert.ok(res.text.includes("concrete example"));
  }

  const summary = await finish(student, id);

  assert.equal(summary.status, 200);
  assert.ok(summary.json.data.summary.length > 0);

  const again = await finish(student, id);

  assert.equal(again.status, 200);
  assert.equal(again.json.data.summary, summary.json.data.summary);

  assert.equal((await answer(student, id, 0)).status, 409);
});

test("an answer for a question that is not next gives 409", async () => {
  const { student, id } = await startedSession("Practice Skip");

  assert.equal((await answer(student, id, 3)).status, 409);
});

test("the same question can not be answered twice", async () => {
  const { student, id } = await startedSession("Practice Same Question");

  assert.equal((await answer(student, id, 0)).status, 200);
  assert.equal((await answer(student, id, 0)).status, 409);
});

test("two answers for the same question at the same time give one 200 and one 409", async () => {
  const { student, id } = await startedSession("Practice Answer Race");
  const results = await Promise.all([answer(student, id, 0), answer(student, id, 0)]);

  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
});

test("an empty or too long answer gives 400", async () => {
  const { student, id } = await startedSession("Practice Bad Answer");

  assert.equal((await answer(student, id, 0, "   ")).status, 400);
  assert.equal((await answer(student, id, 0, "x".repeat(2001))).status, 400);
  assert.equal((await answer(student, id, 0, "..")).status, 400);
  assert.equal((await answer(student, id, 0)).status, 200);
});

test("another student can not use my session", async () => {
  const { id } = await startedSession("Practice Owner");
  const other = await newStudent("Practice Other");

  assert.equal((await answer(other, id, 0)).status, 404);
  assert.equal((await finish(other, id)).status, 404);
});

test("answering without a login gives 401", async () => {
  const res = await fetch(`${API_URL}/api/practice/answer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId: "abc", position: 0, answer: "Hi" }),
  });

  assert.equal(res.status, 401);
});

test("finish before the last answer gives 409", async () => {
  const { student, id } = await startedSession("Practice Early Finish");

  assert.equal((await answer(student, id, 0)).status, 200);
  assert.equal((await finish(student, id)).status, 409);
});

test("the status shows no session before practicing and the session after starting", async () => {
  const student = await newStudent("Practice Status");

  const before = await api("/api/practice", { cookie: student });

  assert.equal(before.status, 200);
  assert.equal(before.json.data.enabled, true);
  assert.equal(before.json.data.demo, false);
  assert.equal(before.json.data.today, null);
  assert.deepEqual(before.json.data.sessions, []);

  const started = await start(student);
  const after = await api("/api/practice", { cookie: student });
  const [session] = after.json.data.sessions;

  assert.equal(after.json.data.today.id, started.json.data.id);
  assert.equal(after.json.data.today.turns.length, 0);
  assert.equal(session.total, 7);
  assert.equal(session.answered, 0);
  assert.equal(session.completed, false);
});

test("the status marks the demo student", async () => {
  const demo = await login("yashwanth.student@example.com", "123456");
  const res = await api("/api/practice", { cookie: demo });

  assert.equal(res.status, 200);
  assert.equal(res.json.data.demo, true);
});

test("a session shows its saved answers and feedback", async () => {
  const { student, id } = await startedSession("Practice Detail");

  await answer(student, id, 0, "My first answer");

  const res = await api(`/api/practice/${id}`, { cookie: student });

  assert.equal(res.status, 200);
  assert.equal(res.json.data.questions.length, 7);
  assert.equal(res.json.data.completed, false);
  assert.equal(res.json.data.turns.length, 1);
  assert.equal(res.json.data.turns[0].answer, "My first answer");
  assert.ok(res.json.data.turns[0].feedback.includes("concrete example"));
});

test("another student can not read my session", async () => {
  const { id } = await startedSession("Practice Private");
  const other = await newStudent("Practice Snoop");

  assert.equal((await api(`/api/practice/${id}`, { cookie: other })).status, 404);
  assert.equal((await api("/api/practice/does-not-exist", { cookie: other })).status, 404);
});

test("the read routes need a student login", async () => {
  const mentor = await loginAsMentor();

  assert.equal((await api("/api/practice")).status, 401);
  assert.equal((await api("/api/practice/abc")).status, 401);
  assert.equal((await api("/api/practice", { cookie: mentor })).status, 403);
});
