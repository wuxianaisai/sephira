
import { describe, expect, it } from "vitest";

import {
  FixedClock,
  SystemClock
} from "../src/shared/clock.js";

describe("Clock", () => {
  it("returns the configured time", () => {
    const expected = new Date("2026-12-15T10:00:00.000Z");
    const clock = new FixedClock(expected);

    expect(clock.now()).toEqual(expected);
  });

  it("returns independent Date instances", () => {
    const clock = new FixedClock(
      new Date("2026-12-15T10:00:00.000Z")
    );

    const first = clock.now();
    first.setFullYear(2000);

    expect(clock.now().getFullYear()).toBe(2026);
  });

  it("returns a valid date from SystemClock", () => {
    const clock = new SystemClock();

    expect(clock.now()).toBeInstanceOf(Date);
    expect(Number.isNaN(clock.now().getTime())).toBe(false);
  });
});
