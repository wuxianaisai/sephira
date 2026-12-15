
import { describe, expect, it } from "vitest";

import {
  Entity,
  type EntityProps
} from "../src/domain/entities/entity.js";

import { toEntityId } from "../src/shared/identity.js";

class TestEntity extends Entity {
  constructor(props: EntityProps) {
    super(props);
  }
}

describe("Entity", () => {
  const createdAt = new Date("2026-12-15T10:00:00.000Z");

  const entity = new TestEntity({
    id: toEntityId("entity-001"),
    type: "task",
    createdAt,
    updatedAt: createdAt
  });

  it("stores an entity ID", () => {
    expect(entity.id).toBe("entity-001");
  });

  it("stores an entity type", () => {
    expect(entity.type).toBe("task");
  });

  it("returns a copy of createdAt", () => {
    const date = entity.createdAt;

    date.setFullYear(2000);

    expect(entity.createdAt.getFullYear()).toBe(2026);
  });

  it("returns a copy of updatedAt", () => {
    expect(entity.updatedAt).not.toBe(entity.updatedAt);
  });
});
