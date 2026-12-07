import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import pkg from "@prisma/client";
import {
  api,
  berlinSlot,
  findMentor,
  loginAsMentor,
  newStudent,
  randomWeekdayDate,
} from "./helpers.mjs";

const prisma = new pkg.PrismaClient();

let student;
let studentId;
let mentorCookie;
let mentor;

before(async () => {
  student = await newStudent("Test Student Expired");
  studentId = (await api("/api/me", { cookie: student })).json.data.id;
  mentorCookie = await loginAsMentor();
  mentor = await findMentor(student);
});

after(() => prisma.$disconnect());

// The API does not allow booking in the past, so the test writes the old request directly.
function oldPendingRequest(daysAgo) {
  const date = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
  date.setUTCMinutes(0, 0, 0);

  return prisma.interview.create({
    data: {
      topic: "Expired Request",
      date,
      status: "PENDING",
      userId: studentId,
      mentorId: mentor.id,
    },
  });
}

test("a mentor can not accept a request whose time has passed", async () => {
  const old = await oldPendingRequest(400);

  const res = await api(`/api/mentor/interviews/${old.id}/accept`, {
    method: "PATCH",
    cookie: mentorCookie,
  });

  assert.equal(res.status, 409);
  assert.match(res.json.error, /past its time/);
});

test("a mentor can not reject a request whose time has passed", async () => {
  const old = await oldPendingRequest(401);

  const res = await api(`/api/mentor/interviews/${old.id}/reject`, {
    method: "PATCH",
    cookie: mentorCookie,
  });

  assert.equal(res.status, 409);
  assert.match(res.json.error, /past its time/);
});

test("the student can reschedule an expired request", async () => {
  const old = await oldPendingRequest(402);

  const res = await api(`/api/interviews/${old.id}/reschedule`, {
    method: "PATCH",
    cookie: student,
    body: { date: berlinSlot(randomWeekdayDate(), "13:00"), mentorId: mentor.id },
  });

  assert.equal(res.status, 200);
  assert.equal(res.json.data.status, "PENDING");
  assert.ok(new Date(res.json.data.date) > new Date());
});
