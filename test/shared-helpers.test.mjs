// compensatedSum and repeatKey live once, in charts-shared.js. This file checks that the three builders reach that one body
// (and fails if a builder goes back to a copy of its own), and that the shared body does what the copies did.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { shared, runEntry } = require("./load.cjs");

const HELPERS = ["compensatedSum", "repeatKey"];

// Replaces a shared helper with a counting wrapper for the length of one call, and always puts the original back.
function countCalls(helper, run) {
  const original = shared[helper];
  let calls = 0;
  shared[helper] = function (...args) {
    calls += 1;
    return original.apply(this, args);
  };
  try {
    run();
  } finally {
    shared[helper] = original;
  }
  return calls;
}

for (const family of ["xychart", "pie", "radar"]) {
  const entry = JSON.parse(readFileSync(new URL(`./goldens/${family}.json`, import.meta.url), "utf8"))[0];
  for (const helper of HELPERS) {
    test(`${family} builder reaches the shared ${helper}`, () => {
      const calls = countCalls(helper, () => runEntry(entry));
      assert.ok(calls > 0, `the ${family} builder never called the shared ${helper}, so it has a copy of its own`);
    });
  }
}

test("the shared helpers are exported once each", () => {
  for (const helper of HELPERS) assert.equal(typeof shared[helper], "function");
});

test("compensatedSum keeps a small value beside a huge one", () => {
  assert.equal(shared.compensatedSum([1e16, 1, 1]), 10000000000000002);
});

test("compensatedSum returns a sum that is not finite as a plain sum gives it", () => {
  assert.equal(shared.compensatedSum([1e308, 1e308]), Infinity);
  assert.ok(Number.isNaN(shared.compensatedSum([1, NaN])));
});

// The two strings a builder passes: what draws as nothing, and what Chromium draws as ink anyway.
const PARTS = Object.freeze({ invisibleOne: String.raw`(?:(?![᠏])[\s​-‍﻿])`, drawnMarks: String.raw`[᠏]` });

test("repeatKey removes invisible characters and folds white space, and keeps case", () => {
  assert.equal(shared.repeatKey("New​ York", PARTS), "New York");
  assert.equal(shared.repeatKey("  New   York  ", PARTS), "New York");
  assert.equal(shared.repeatKey("North", PARTS), "North");
  assert.notEqual(shared.repeatKey("North", PARTS), shared.repeatKey("NORTH", PARTS));
});

test("repeatKey keeps a joiner between two pictographs and removes one beside a letter", () => {
  const family = "\u{1F468}‍\u{1F469}";
  assert.equal(shared.repeatKey(family, PARTS), family);
  assert.equal(shared.repeatKey("a‍b", PARTS), "ab");
});

test("repeatKey builds its patterns once for one pair of strings and once for another", () => {
  const other = Object.freeze({ invisibleOne: String.raw`(?:[​])`, drawnMarks: String.raw`[᠏]` });
  assert.equal(shared.repeatKey("a​b", PARTS), "ab");
  assert.equal(shared.repeatKey("a​b", other), "ab");
  assert.equal(shared.repeatKey("a‌b", other), "a‌b");
  assert.equal(shared.repeatKey("a‌b", PARTS), "ab");
});
