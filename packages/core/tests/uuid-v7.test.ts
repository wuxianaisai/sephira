
import { describe, expect, it } from "vitest";

import { FixedClock } from "../src/shared/clock.js";
import { UuidV7Generator } from "../src/shared/uuid-v7.js";

class TestRandomSource {
  getRandomBytes(length: number): Uint8Array {
    return new Uint8Array(length);
  }
}

describe("UuidV7Generator", () => {
  it("generates a valid UUIDv7", () => {
    const generator = new UuidV7Generator(
      new FixedClock(new Date("2026-12-15T10:00:00.000Z")),
      new TestRandomSource()
    );

    const id = generator.generate();

    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    );
  });

  it("generates IDs with the configured timestamp", () => {
    const timestamp = new Date("2026-12-15T10:00:00.000Z").getTime();

    const generator = new UuidV7Generator(
      new FixedClock(new Date(timestamp)),
      new TestRandomSource()
    );

    const id = generator.generate();
    const extractedTimestamp = parseInt(
      id.replaceAll("-", "").slice(0, 12),
      16
    );

    expect(extractedTimestamp).toBe(timestamp);
  });

  it("generates different IDs with different random bytes", () => {
    let counter = 0;

    const random = {
      getRandomBytes(length: number): Uint8Array {
        const bytes = new Uint8Array(length);
        bytes[15] = counter++;
        return bytes;
      }
    };

    const generator = new UuidV7Generator(
      new FixedClock(new Date("2026-12-15T10:00:00.000Z")),
      random
    );

    expect(generator.generate()).not.toBe(generator.generate());
  });

  it("rejects an invalid random source", () => {
    const random = {
      getRandomBytes(): Uint8Array {
        return new Uint8Array(8);
      }
    };

    const generator = new UuidV7Generator(
      new FixedClock(new Date("2026-12-15T10:00:00.000Z")),
      random
    );

    expect(() => generator.generate()).toThrow(
      "Random source must return exactly 16 bytes"
    );
  });
});
