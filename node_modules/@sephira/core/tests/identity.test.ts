
import { describe, expect, it } from "vitest";

import { toEntityId } from "../src/shared/identity.js";

describe("Entity Identity", () => {
  it("converts a string into an entity ID", () => {
    const id = toEntityId("task-001");

    expect(id).toBe("task-001");
  });

  it("rejects an empty ID", () => {
    expect(() => toEntityId("")).toThrow(
      "Entity ID cannot be empty"
    );
  });

  it("rejects an ID containing only spaces", () => {
    expect(() => toEntityId("   ")).toThrow();
  });
});
