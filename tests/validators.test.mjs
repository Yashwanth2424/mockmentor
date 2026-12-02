import { test } from "node:test";
import assert from "node:assert/strict";
import {
  availabilitySchema,
  completeSchema,
  meetingLinkSchema,
  signupSchema,
} from "../src/lib/validators.js";

const valid = { rating: 4, feedback: "  Clear answers  ", strengths: " React ", improvements: "" };

function firstError(input) {
  const result = completeSchema.safeParse(input);
  assert.equal(result.success, false);
  return result.error.issues[0].message;
}

test("accepts valid feedback and trims the text", () => {
  const result = completeSchema.safeParse(valid);
  assert.equal(result.success, true);
  assert.equal(result.data.feedback, "Clear answers");
  assert.equal(result.data.strengths, "React");
});

test("strengths and improvements are optional", () => {
  assert.equal(completeSchema.safeParse({ rating: 5, feedback: "Good job" }).success, true);
});

test("rejects a rating that is not a whole number from 1 to 5", () => {
  for (const rating of [0, 6, 4.5, "5", undefined]) {
    assert.equal(firstError({ ...valid, rating }), "Rating must be between 1 and 5");
  }
});

test("rejects feedback that is too short after trimming", () => {
  assert.equal(
    firstError({ ...valid, feedback: "   ok   " }),
    "Feedback must be at least 5 characters",
  );
  assert.equal(
    firstError({ ...valid, feedback: undefined }),
    "Feedback must be at least 5 characters",
  );
});

test("rejects text that is too long", () => {
  const long = "a".repeat(1001);
  assert.equal(firstError({ ...valid, feedback: long }), "Feedback too long");
  assert.equal(firstError({ ...valid, strengths: long }), "Strengths too long");
  assert.equal(firstError({ ...valid, improvements: long }), "Improvements too long");
});

test("signup rejects a name that is only spaces", () => {
  const result = signupSchema.safeParse({
    name: "   ",
    email: "a@example.com",
    password: "secret1",
  });
  assert.equal(result.success, false);
  assert.equal(result.error.issues[0].message, "Name must be at least 2 characters");
});

test("signup trims the name and email and lowercases the email", () => {
  const result = signupSchema.safeParse({
    name: "  Ravi  ",
    email: "  Ravi@Example.com ",
    password: "secret1",
  });
  assert.equal(result.success, true);
  assert.equal(result.data.name, "Ravi");
  assert.equal(result.data.email, "ravi@example.com");
});

test("availability rejects the same day twice", () => {
  const monday = { dayOfWeek: 1, startHour: 9, endHour: 12 };
  const result = availabilitySchema.safeParse({
    availability: [monday, { ...monday, startHour: 13, endHour: 17 }],
  });
  assert.equal(result.success, false);
  assert.equal(result.error.issues[0].message, "Each day can only be added once");
});

test("availability accepts different days", () => {
  const result = availabilitySchema.safeParse({
    availability: [
      { dayOfWeek: 1, startHour: 9, endHour: 12 },
      { dayOfWeek: 2, startHour: 9, endHour: 12 },
    ],
  });
  assert.equal(result.success, true);
});

test("a meeting link must start with https://", () => {
  const ok = meetingLinkSchema.safeParse({
    meetingLink: "  https://meet.google.com/abc-defg-hij  ",
  });

  assert.equal(ok.success, true);
  assert.equal(ok.data.meetingLink, "https://meet.google.com/abc-defg-hij");

  for (const bad of [
    "http://meet.google.com/abc",
    "javascript:alert(1)",
    "ftp://example.com/file",
    "meet.google.com/abc",
    "https://localhost/room",
    "https://user:secret@example.com/room",
    "just some text",
  ]) {
    assert.equal(meetingLinkSchema.safeParse({ meetingLink: bad }).success, false, bad);
  }
});

test("an empty meeting link removes the link", () => {
  assert.equal(meetingLinkSchema.safeParse({ meetingLink: "   " }).data.meetingLink, null);
});

test("a meeting link can have at most 300 characters", () => {
  const long = `https://example.com/${"a".repeat(300)}`;

  assert.equal(meetingLinkSchema.safeParse({ meetingLink: long }).success, false);
});
