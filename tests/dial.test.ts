import assert from "node:assert/strict";
import { test } from "node:test";
import * as fc from "fast-check";
import { dialKey, percent } from "../modules/dial.ts";

test("the drag result stays in range, rounds once and never reverses", () => {
  const position = fc.double({ min: -10000, max: 10000, noNaN: true });
  fc.assert(fc.property(position, position, (a, b) => {
    const value = percent(a);
    assert.ok(Number.isInteger(value) && value >= 0 && value <= 100);
    assert.equal(percent(value), value);
    if (a <= 0) assert.equal(value, 0);
    else if (a >= 100) assert.equal(value, 100);
    else assert.ok(Math.abs(value - a) <= 0.5);
    if (a <= b) assert.ok(value <= percent(b));
  }), { numRuns: 1000 });
});

test("keyboard sequences agree with the dial model at every step", () => {
  const steps = {
    ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1,
    PageUp: 10, PageDown: -10, Home: -100, End: 100,
  };
  const keys = fc.array(fc.constantFrom(...Object.keys(steps) as (keyof typeof steps)[]),
    { minLength: 1, maxLength: 100 });
  fc.assert(fc.property(fc.integer({ min: 0, max: 100 }), keys, (start, sequence) => {
    let value = start;
    for (const key of sequence) {
      const next = dialKey(value, key);
      assert.equal(next, Math.min(100, Math.max(0, value + steps[key])));
      value = next;
    }
    for (const key of ["Tab", "Escape", "Enter", "constructor"]) {
      assert.equal(dialKey(value, key), undefined);
    }
  }));
});
