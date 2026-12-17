import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { SqliteDatabase } from "../src/database/sqlite-database.js";
import { SqliteEntityRepository } from "../src/repositories/sqlite-entity-repository.js";
import { Entity, Task } from "@sephira/core";
import type { EntityId, EntityProps } from "@sephira/core";

class ProjectEntity extends Entity {
  constructor(props: EntityProps) {
    super({ ...props, type: "project" });
  }
}

function serializeTask(task: Task): string {
  return JSON.stringify({
    id: task.id,
    type: task.type,
    title: task.title,
    description: task.description,
    status: task.status,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString()
  });
}

function deserializeTask(data: string): Task {
  const parsed = JSON.parse(data);

  return new Task({
    id: parsed.id,
    title: parsed.title,
    description: parsed.description,
    status: parsed.status,
    createdAt: new Date(parsed.createdAt),
    updatedAt: new Date(parsed.updatedAt)
  });
}

function serializeProject(project: ProjectEntity): string {
  return JSON.stringify({
    id: project.id,
    type: project.type,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString()
  });
}

function deserializeProject(data: string): ProjectEntity {
  const parsed = JSON.parse(data);

  return new ProjectEntity({
    id: parsed.id,
    type: "project",
    createdAt: new Date(parsed.createdAt),
    updatedAt: new Date(parsed.updatedAt)
  });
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
      deserializeTask,
      serializeTask
    );

    const projectRepository = new SqliteEntityRepository<ProjectEntity>(
      database.connection,
      deserializeProject,
      serializeProject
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
    ).rejects.toThrow(
      "Cannot overwrite an entity with a different type"
    );

    const savedTask = await taskRepository.findById(id);

    expect(savedTask).not.toBeNull();
    expect(savedTask?.type).toBe("task");
    expect(savedTask?.title).toBe("Test task");
  });

  it("should delete only entities of the configured type", async () => {
    const taskRepository = new SqliteEntityRepository<Task>(
      database.connection,
      deserializeTask,
      serializeTask,
      "task"
    );

    const projectRepository = new SqliteEntityRepository<ProjectEntity>(
      database.connection,
      deserializeProject,
      serializeProject,
      "project"
    );

    const now = new Date("2026-01-01T10:00:00.000Z");

    const task = new Task({
      id: "task-scoped-delete" as EntityId,
      title: "Test task",
      createdAt: now,
      updatedAt: now
    });

    const project = new ProjectEntity({
      id: "project-scoped-delete" as EntityId,
      type: "project",
      createdAt: now,
      updatedAt: now
    });

    await taskRepository.save(task);
    await projectRepository.save(project);

    await taskRepository.delete(project.id);

    expect(await projectRepository.exists(project.id)).toBe(true);

    await taskRepository.delete(task.id);

    expect(await taskRepository.exists(task.id)).toBe(false);
    expect(await projectRepository.exists(project.id)).toBe(true);
  });

  it("should return null when an entity does not exist", async () => {
    const repository = new SqliteEntityRepository<Task>(
      database.connection,
      deserializeTask,
      serializeTask
    );

    const result = await repository.findById(
      "missing-task" as EntityId
    );

    expect(result).toBeNull();
  });

  it("should check whether an entity exists", async () => {
    const repository = new SqliteEntityRepository<Task>(
      database.connection,
      deserializeTask,
      serializeTask
    );

    const now = new Date("2026-01-01T10:00:00.000Z");

    const task = new Task({
      id: "task-exists" as EntityId,
      title: "Test task",
      createdAt: now,
      updatedAt: now
    });

    expect(await repository.exists(task.id)).toBe(false);

    await repository.save(task);

    expect(await repository.exists(task.id)).toBe(true);
  });

  it("should delete an entity by ID", async () => {
    const repository = new SqliteEntityRepository<Task>(
      database.connection,
      deserializeTask,
      serializeTask
    );

    const now = new Date("2026-01-01T10:00:00.000Z");

    const task = new Task({
      id: "task-delete" as EntityId,
      title: "Task to delete",
      createdAt: now,
      updatedAt: now
    });

    await repository.save(task);

    expect(await repository.exists(task.id)).toBe(true);

    await repository.delete(task.id);

    expect(await repository.exists(task.id)).toBe(false);
    expect(await repository.findById(task.id)).toBeNull();
  });

  it("should return entities ordered by creation date", async () => {
    const repository = new SqliteEntityRepository<Task>(
      database.connection,
      deserializeTask,
      serializeTask
    );

    const dates = [
      new Date("2026-01-03T10:00:00.000Z"),
      new Date("2026-01-01T10:00:00.000Z"),
      new Date("2026-01-02T10:00:00.000Z")
    ];

    for (let i = 0; i < dates.length; i++) {
      const date = dates[i]!;

      await repository.save(
        new Task({
          id: `task-${i}` as EntityId,
          title: `Task ${i}`,
          createdAt: date,
          updatedAt: date
        })
      );
    }

    const result = await repository.findAll();

    expect(result.map((task) => task.id)).toEqual([
      "task-1",
      "task-2",
      "task-0"
    ]);
  });

  it("should return only entities of the configured type", async () => {
    const taskRepository = new SqliteEntityRepository<Task>(
      database.connection,
      deserializeTask,
      serializeTask,
      "task"
    );

    const projectRepository = new SqliteEntityRepository<ProjectEntity>(
      database.connection,
      deserializeProject,
      serializeProject,
      "project"
    );

    const now = new Date("2026-01-01T10:00:00.000Z");

    const task = new Task({
      id: "task-filter" as EntityId,
      title: "Test task",
      createdAt: now,
      updatedAt: now
    });

    const project = new ProjectEntity({
      id: "project-filter" as EntityId,
      type: "project",
      createdAt: now,
      updatedAt: now
    });

    await taskRepository.save(task);
    await projectRepository.save(project);

    const tasks = await taskRepository.findAll();

    expect(tasks).toHaveLength(1);
    expect(tasks[0]?.id).toBe(task.id);

    expect(
      await taskRepository.findById(project.id)
    ).toBeNull();
  });

  it("should reject saving an entity with an unexpected type", async () => {
    const taskRepository = new SqliteEntityRepository<Task>(
      database.connection,
      deserializeTask,
      serializeTask,
      "task"
    );

    const now = new Date("2026-01-01T10:00:00.000Z");

    const project = new ProjectEntity({
      id: "project-wrong-type" as EntityId,
      type: "project",
      createdAt: now,
      updatedAt: now
    });

    await expect(
      taskRepository.save(project as unknown as Task)
    ).rejects.toThrow(
      'Expected entity type "task", received "project"'
    );
  });

  it("should allow updating an entity of the same type", async () => {
    const id = "01912345-6789-7abc-8def-0123456789ac" as EntityId;
    const now = new Date("2026-01-01T10:00:00Z");

    const repository = new SqliteEntityRepository<Task>(
      database.connection,
      deserializeTask,
      serializeTask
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
