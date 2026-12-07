import { test } from "node:test";
import assert from "node:assert/strict";
import { sortInterviews } from "../src/lib/sortInterviews.js";

const NOW = new Date("2026-12-01T12:00:00Z");

function ids(list) {
  return list.map((i) => i.id);
}

test("upcoming interviews come first, soonest on top", () => {
  const list = [
    { id: "later", date: "2026-12-20T10:00:00Z" },
    { id: "soon", date: "2026-12-02T10:00:00Z" },
  ];

  assert.deepEqual(ids(sortInterviews(list, NOW)), ["soon", "later"]);
});

test("past interviews come after the upcoming ones, newest on top", () => {
  const list = [
    { id: "old", date: "2026-10-14T10:00:00Z" },
    { id: "upcoming", date: "2026-12-15T10:00:00Z" },
    { id: "recent", date: "2026-11-19T10:00:00Z" },
  ];

  assert.deepEqual(ids(sortInterviews(list, NOW)), ["upcoming", "recent", "old"]);
});

test("sorting does not change the list it was given", () => {
  const list = [
    { id: "b", date: "2026-12-20T10:00:00Z" },
    { id: "a", date: "2026-12-02T10:00:00Z" },
  ];

  sortInterviews(list, NOW);

  assert.deepEqual(ids(list), ["b", "a"]);
});
