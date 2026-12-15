import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { SqliteDatabase } from "../src/database/sqlite-database.js";
import { SqliteEntityRepository } from "../src/repositories/sqlite-entity-repository.js";
import { Entity } from "@sephira/core";
import type { EntityId, EntityProps } from "@sephira/core";
import { Task } from "@sephira/core";

class ProjectEntity extends Entity {
  constructor(props: EntityProps) {
    super({ ...props, type: "project" });
  }
}

describe("SqliteEntityRepository", () => {
  let database: SqliteDatabase;

  beforeEach(async () => {
    database = new SqliteDatabase();
    await database.initialize();

    database.connection.run(`
      CREATE TABLE entities (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        data TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `);
  });

  afterEach(() => {
    database.close();
  });

  it("should prevent overwriting an entity with a different type", async () => {
    const id = "01912345-6789-7abc-8def-0123456789ab" as EntityId;
    const now = new Date("2026-01-01T10:00:00Z");

    const task = new Task({
      id,
      title: "Test task",
      createdAt: now,
      updatedAt: now
    });

    const taskRepository = new SqliteEntityRepository<Task>(
      database.connection,
      (data) => {
        const parsed = JSON.parse(data);
        return new Task({
          ...parsed,
          createdAt: new Date(parsed.createdAt),
          updatedAt: new Date(parsed.updatedAt)
        });
      },
      (entity) => JSON.stringify(entity)
    );

    const projectRepository = new SqliteEntityRepository<ProjectEntity>(
      database.connection,
      (data) => {
        const parsed = JSON.parse(data);
        return new ProjectEntity({
          id: parsed.id,
          type: "project",
          createdAt: new Date(parsed.createdAt),
          updatedAt: new Date(parsed.updatedAt)
        });
      },
      (entity) => JSON.stringify(entity)
    );

    await taskRepository.save(task);

    const project = new ProjectEntity({
      id,
      type: "project",
      createdAt: now,
      updatedAt: now
    });

    await expect(
      projectRepository.save(project)
    ).rejects.toThrow("Cannot overwrite an entity with a different type");

    const savedTask = await taskRepository.findById(id);

    expect(savedTask).not.toBeNull();
    expect(savedTask?.type).toBe("task");
    expect(savedTask?.title).toBe("Test task");
  });

  it("should allow updating an entity of the same type", async () => {
    const id = "01912345-6789-7abc-8def-0123456789ac" as EntityId;
    const now = new Date("2026-01-01T10:00:00Z");

    const repository = new SqliteEntityRepository<Task>(
      database.connection,
      (data) => {
        const parsed = JSON.parse(data);
        return new Task({
          ...parsed,
          createdAt: new Date(parsed.createdAt),
          updatedAt: new Date(parsed.updatedAt)
        });
      },
      (entity) => JSON.stringify(entity)
    );

    const firstTask = new Task({
      id,
      title: "Original title",
      createdAt: now,
      updatedAt: now
    });

    const updatedTask = firstTask.rename(
      "Updated title",
      new Date("2026-01-02T10:00:00Z")
    );

    await repository.save(firstTask);
    await repository.save(updatedTask);

    const result = await repository.findById(id);

    expect(result?.title).toBe("Updated title");
  });
});