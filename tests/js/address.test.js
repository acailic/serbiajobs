import assert from "node:assert/strict";
import { test } from "node:test";
import { forCode, parent, parse } from "../../site/js/address.js";

test("The address names a major group, a sub-major group or an occupation", () => {
  assert.equal(parse("#/2"), "2");
  assert.equal(parse("#/25"), "25");
  assert.equal(parse("#/2512"), "2512");
  assert.equal(parse("#/0"), "0");
  assert.equal(parse("#/01"), "01");
});

test("Anything else is the plain map", () => {
  for (const hash of ["", "#", "#/", "#/abc", "#/25121", "#2512", "#/25/12", null, undefined]) {
    assert.equal(parse(hash), null, String(hash));
  }
});

test("The address of a code, and the parent on each level", () => {
  assert.equal(forCode("2512"), "#/2512");
  assert.equal(parent("2512"), "25");
  assert.equal(parent("25"), "2");
  assert.equal(parent("2"), null);
});
