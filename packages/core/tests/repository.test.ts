
import { describe, expect, it } from "vitest";

import type { Repository } from "../src/application/ports/repository.js";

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

class InMemoryRepository implements Repository<TestEntity> {
  private readonly entities = new Map<string, TestEntity>();

  async findById(id: ReturnType<typeof toEntityId>) {
    return this.entities.get(id) ?? null;
  }

  async findAll(): Promise<readonly TestEntity[]> {
    return [...this.entities.values()];
  }

  async save(entity: TestEntity): Promise<void> {
    this.entities.set(entity.id, entity);
  }

  async delete(id: ReturnType<typeof toEntityId>): Promise<void> {
    this.entities.delete(id);
  }

  async exists(id: ReturnType<typeof toEntityId>): Promise<boolean> {
    return this.entities.has(id);
  }
}

describe("Repository", () => {
  it("saves and retrieves an entity", async () => {
    const repository = new InMemoryRepository();

    const entity = new TestEntity({
      id: toEntityId("entity-001"),
      type: "task",
      createdAt: new Date(),
      updatedAt: new Date()
    });

    await repository.save(entity);

    const result = await repository.findById(entity.id);

    expect(result).toBe(entity);
  });

  it("returns null for a missing entity", async () => {
    const repository = new InMemoryRepository();

    const result = await repository.findById(
      toEntityId("missing")
    );

    expect(result).toBeNull();
  });

  it("checks whether an entity exists", async () => {
    const repository = new InMemoryRepository();

    const entity = new TestEntity({
      id: toEntityId("entity-002"),
      type: "project",
      createdAt: new Date(),
      updatedAt: new Date()
    });

    await repository.save(entity);

    expect(await repository.exists(entity.id)).toBe(true);
    expect(await repository.exists(toEntityId("missing"))).toBe(false);
  });

  it("deletes an entity", async () => {
    const repository = new InMemoryRepository();

    const entity = new TestEntity({
      id: toEntityId("entity-003"),
      type: "note",
      createdAt: new Date(),
      updatedAt: new Date()
    });

    await repository.save(entity);
    await repository.delete(entity.id);

    expect(await repository.exists(entity.id)).toBe(false);
  });

  it("returns all stored entities", async () => {
    const repository = new InMemoryRepository();

    for (let i = 1; i <= 3; i++) {
      await repository.save(
        new TestEntity({
          id: toEntityId(`entity-00${i}`),
          type: "task",
          createdAt: new Date(),
          updatedAt: new Date()
        })
      );
    }

    expect(await repository.findAll()).toHaveLength(3);
  });
});
