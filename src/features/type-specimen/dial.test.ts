import assert from "node:assert/strict";
import { test } from "node:test";
import { array, assert as assertProperty, constantFrom, double, integer, property } from "fast-check";
import { dialKey, percent } from "./internal/dial.client.ts";

test("the drag result stays in range, rounds once and never reverses", () => {
  const position = double({ min: -10_000, max: 10_000, noNaN: true });
  return assertProperty(
    property(position, position, (a, b) => {
      const value = percent(a);
      assert.ok(Number.isInteger(value) && value >= 0 && value <= 100);
      assert.equal(percent(value), value);
      if (a <= 0) {
        assert.equal(value, 0);
      } else if (a >= 100) {
        assert.equal(value, 100);
      } else {
        assert.ok(Math.abs(value - a) <= 0.5);
      }
      if (a <= b) {
        assert.ok(value <= percent(b));
      }
    }),
    { numRuns: 1000 },
  );
});

test("keyboard sequences agree with the dial model at every step", () => {
  const steps: Record<string, number> = {
    ArrowUp: 1,
    ArrowRight: 1,
    ArrowDown: -1,
    ArrowLeft: -1,
    PageUp: 10,
    PageDown: -10,
    Home: -100,
    End: 100,
  };
  const keys = array(constantFrom(...Object.keys(steps)), { minLength: 1, maxLength: 100 });
  return assertProperty(
    property(integer({ min: 0, max: 100 }), keys, (start, sequence) => {
      let value = start;
      for (const key of sequence) {
        const next = dialKey(value, key);
        assert.equal(next, Math.min(100, Math.max(0, value + steps[key])));
        value = next;
      }
      for (const key of ["Tab", "Escape", "Enter", "constructor"]) {
        assert.equal(dialKey(value, key), undefined);
      }
    }),
  );
});
