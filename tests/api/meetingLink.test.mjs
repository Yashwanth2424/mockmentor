import { test, before } from "node:test";
import assert from "node:assert/strict";
import {
  api,
  berlinSlot,
  findMentor,
  loginAsMentor,
  newStudent,
  randomWeekdayDate,
} from "./helpers.mjs";

const LINK = "https://meet.google.com/abc-defg-hij";

let student;
let mentorCookie;
let mentor;
let day;

before(async () => {
  student = await newStudent("Test Student Link");
  mentorCookie = await loginAsMentor();
  mentor = await findMentor(student);
  day = randomWeekdayDate();
});

async function book(time) {
  const res = await api("/api/interviews/book", {
    method: "POST",
    cookie: student,
    body: { topic: "Meeting Link", mentorId: mentor.id, date: berlinSlot(day, time) },
  });
  assert.equal(res.status, 201);
  return res.json.data.id;
}

async function accepted(time) {
  const id = await book(time);
  const res = await api(`/api/mentor/interviews/${id}/accept`, {
    method: "PATCH",
    cookie: mentorCookie,
  });
  assert.equal(res.status, 200);
  return id;
}

function saveLink(id, meetingLink, cookie = mentorCookie) {
  return api(`/api/mentor/interviews/${id}/link`, {
    method: "PATCH",
    cookie,
    body: { meetingLink },
  });
}

test("the mentor saves a link and the student can read it", async () => {
  const id = await accepted("09:00");

  const saved = await saveLink(id, LINK);

  assert.equal(saved.status, 200);
  assert.equal(saved.json.data.meetingLink, LINK);

  const seen = await api(`/api/interviews/${id}`, { cookie: student });

  assert.equal(seen.json.data.meetingLink, LINK);
});

test("an empty link removes the saved link", async () => {
  const id = await accepted("09:30");

  await saveLink(id, LINK);

  const removed = await saveLink(id, "");

  assert.equal(removed.status, 200);
  assert.equal(removed.json.data.meetingLink, null);
});

test("a link that is not https gives 400", async () => {
  const id = await accepted("10:00");

  assert.equal((await saveLink(id, "http://example.com/room")).status, 400);
  assert.equal((await saveLink(id, "javascript:alert(1)")).status, 400);
});

test("a student can not save a link", async () => {
  const id = await accepted("10:30");

  assert.equal((await saveLink(id, LINK, student)).status, 403);
});

test("a link can not be saved for a pending interview", async () => {
  const id = await book("11:00");

  assert.equal((await saveLink(id, LINK)).status, 409);
});

test("a link can not be saved after the interview was cancelled", async () => {
  const id = await accepted("11:30");

  await api(`/api/interviews/${id}/cancel`, { method: "PATCH", cookie: student });

  assert.equal((await saveLink(id, LINK)).status, 409);
});

test("an unknown interview gives 404 and no login gives 401", async () => {
  assert.equal((await saveLink("does-not-exist", LINK)).status, 404);
  assert.equal((await saveLink("does-not-exist", LINK, null)).status, 401);
});

test("rescheduling removes the old link", async () => {
  const id = await accepted("14:00");

  await saveLink(id, LINK);

  const moved = await api(`/api/interviews/${id}/reschedule`, {
    method: "PATCH",
    cookie: student,
    body: { date: berlinSlot(day, "14:30"), mentorId: mentor.id },
  });

  assert.equal(moved.status, 200);
  assert.equal(moved.json.data.status, "PENDING");
  assert.equal(moved.json.data.meetingLink, null);

  const seen = await api(`/api/interviews/${id}`, { cookie: student });

  assert.equal(seen.json.data.meetingLink, null);
});
