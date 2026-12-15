
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  Entity,
  toEntityId,
  FixedClock
} from "@sephira/core";

import { SqliteDatabase } from "../src/database/sqlite-database.js";
import { MigrationRunner } from "../src/migrations/migration-runner.js";
import { initialSchemaMigration } from "../src/migrations/001-initial-schema.js";
import { SqliteEntityRepository } from "../src/repositories/sqlite-entity-repository.js";

class TestTask extends Entity {
  constructor(
    id: string,
    public readonly title: string,
    createdAt: Date,
    updatedAt: Date
  ) {
    super({
      id: toEntityId(id),
      type: "task",
      createdAt,
      updatedAt
    });
  }
}

describe("SqliteEntityRepository", () => {
  let database: SqliteDatabase;
  let repository: SqliteEntityRepository<TestTask>;

  const date = new Date("2026-12-15T10:00:00.000Z");

  const serialize = (entity: TestTask): string =>
    JSON.stringify({
      id: entity.id,
      title: entity.title,
      createdAt: entity.createdAt.toISOString(),
      updatedAt: entity.updatedAt.toISOString()
    });

  const deserialize = (data: string): TestTask => {
    const parsed = JSON.parse(data);

    return new TestTask(
      parsed.id,
      parsed.title,
      new Date(parsed.createdAt),
      new Date(parsed.updatedAt)
    );
  };

  beforeEach(async () => {
    database = new SqliteDatabase();
    await database.initialize();

    const migrations = new MigrationRunner(
      database.connection,
      [initialSchemaMigration]
    );

    migrations.run();

    repository = new SqliteEntityRepository(
      database.connection,
      deserialize,
      serialize
    );
  });

  afterEach(() => {
    database.close();
  });

  it("should save and find an entity", async () => {
    const task = new TestTask(
      "task-1",
      "Learn SQLite",
      date,
      date
    );

    await repository.save(task);

    const result = await repository.findById("task-1");

    expect(result).not.toBeNull();
    expect(result?.title).toBe("Learn SQLite");
  });

  it("should return null when entity does not exist", async () => {
    const result = await repository.findById("missing");

    expect(result).toBeNull();
  });

  it("should update an existing entity", async () => {
    const original = new TestTask(
      "task-1",
      "Old title",
      date,
      date
    );

    const updated = new TestTask(
      "task-1",
      "New title",
      date,
      new Date("2026-12-15T11:00:00.000Z")
    );

    await repository.save(original);
    await repository.save(updated);

    const result = await repository.findById("task-1");

    expect(result?.title).toBe("New title");
    expect(await repository.findAll()).toHaveLength(1);
  });

  it("should return all entities", async () => {
    await repository.save(
      new TestTask("task-1", "First", date, date)
    );

    await repository.save(
      new TestTask("task-2", "Second", date, date)
    );

    const result = await repository.findAll();

    expect(result).toHaveLength(2);
  });

  it("should delete an entity", async () => {
    await repository.save(
      new TestTask("task-1", "Learn SQLite", date, date)
    );

    await repository.delete("task-1");

    expect(await repository.exists("task-1")).toBe(false);
  });

  it("should check whether an entity exists", async () => {
    await repository.save(
      new TestTask("task-1", "Learn SQLite", date, date)
    );

    expect(await repository.exists("task-1")).toBe(true);
    expect(await repository.exists("missing")).toBe(false);
  });
});
