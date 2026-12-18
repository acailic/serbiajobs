import assert from "node:assert/strict";
import { test } from "node:test";
import { employed, iloScore, missing, round100, wage } from "../../site/js/format.js";
import { toCyrillic } from "../../site/js/script.js";

test("Numbers are grouped with a dot, as numbers are written in Serbian", () => {
  assert.equal(employed(114500), "114.500");
  assert.equal(wage(2009371), "2.009.371");
});

test("The number of employed is rounded to hundreds for display; a wage is printed as published", () => {
  assert.equal(round100(60432), 60400);
  assert.equal(employed(60432), "60.400");
  assert.equal(wage(1366633), "1.366.633");
  assert.equal(employed(0), "0");
});

test("A value that was not published says so, in the script of the page", () => {
  assert.equal(employed(null), "nije objavljeno");
  assert.equal(wage(undefined), "nije objavljeno");
  assert.ok(missing(null) && missing(undefined) && !missing(0));
  globalThis.location = { search: "?script=cyr" };
  try {
    assert.equal(employed(null), toCyrillic("nije objavljeno"));
  } finally {
    delete globalThis.location;
  }
});

test("The ILO score is shown whole, from 0 to 100", () => {
  assert.equal(iloScore(0.43), 43);
  assert.equal(iloScore(0.4266), 43);
  assert.equal(iloScore(0), 0);
  assert.equal(iloScore(1), 100);
});
