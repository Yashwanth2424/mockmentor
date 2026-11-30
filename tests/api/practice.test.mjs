import { test } from "node:test";
import assert from "node:assert/strict";
import { api, login, loginAsMentor, newStudent } from "./helpers.mjs";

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
