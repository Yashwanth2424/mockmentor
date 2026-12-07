import { test } from "node:test";
import assert from "node:assert/strict";
import {
  TRANSITIONS,
  canTransition,
  displayStatus,
  isExpired,
} from "../src/lib/interviewStatus.js";

const ALL = ["PENDING", "ACCEPTED", "REJECTED", "COMPLETED", "CANCELLED"];

function allowedFrom(action) {
  return ALL.filter((status) => canTransition(action, status));
}

test("a mentor can only accept or reject a pending interview", () => {
  assert.deepEqual(allowedFrom("accept"), ["PENDING"]);
  assert.deepEqual(allowedFrom("reject"), ["PENDING"]);
});

test("only an accepted interview can be completed", () => {
  assert.deepEqual(allowedFrom("complete"), ["ACCEPTED"]);
});

test("only pending or accepted interviews can be cancelled or rescheduled", () => {
  assert.deepEqual(allowedFrom("cancel"), ["PENDING", "ACCEPTED"]);
  assert.deepEqual(allowedFrom("reschedule"), ["PENDING", "ACCEPTED"]);
});

test("finished interviews cannot change any more", () => {
  for (const status of ["REJECTED", "COMPLETED", "CANCELLED"]) {
    for (const action of Object.keys(TRANSITIONS)) {
      assert.equal(canTransition(action, status), false, `${action} from ${status}`);
    }
  }
});

test("each action leads to the expected status", () => {
  assert.equal(TRANSITIONS.accept.to, "ACCEPTED");
  assert.equal(TRANSITIONS.reject.to, "REJECTED");
  assert.equal(TRANSITIONS.complete.to, "COMPLETED");
  assert.equal(TRANSITIONS.cancel.to, "CANCELLED");
  assert.equal(TRANSITIONS.reschedule.to, "PENDING");
});

test("unknown actions are never allowed", () => {
  assert.equal(canTransition("delete", "PENDING"), false);
});

const NOW = new Date("2026-12-01T12:00:00Z");
const PAST = "2026-11-30T12:00:00Z";
const FUTURE = "2026-12-02T12:00:00Z";

test("a pending request in the past is expired", () => {
  assert.equal(isExpired({ status: "PENDING", date: PAST }, NOW), true);
  assert.equal(displayStatus({ status: "PENDING", date: PAST }, NOW), "EXPIRED");
});

test("a pending request in the future is not expired", () => {
  assert.equal(isExpired({ status: "PENDING", date: FUTURE }, NOW), false);
  assert.equal(displayStatus({ status: "PENDING", date: FUTURE }, NOW), "PENDING");
});

test("only pending requests can expire", () => {
  for (const status of ["ACCEPTED", "COMPLETED", "REJECTED", "CANCELLED"]) {
    assert.equal(displayStatus({ status, date: PAST }, NOW), status);
  }
});

test("only accept and reject need a future date", () => {
  const needFuture = Object.keys(TRANSITIONS).filter(
    (action) => TRANSITIONS[action].needsFutureDate,
  );

  assert.deepEqual(needFuture, ["accept", "reject"]);
});
