import { afterEach, describe, expect, it } from "vitest";

import {
  mkdtemp,
  mkdir,
  rm,
  unlink
} from "node:fs/promises";

import { tmpdir } from "node:os";
import { join } from "node:path";

import { NodeSqliteDatabaseManager } from "../src/database/node-sqlite-database-manager.js";

import { defaultMigrations } from "@sephira/storage-sqlite";

describe("NodeSqliteDatabaseManager", () => {
  let directory: string | null = null;

  afterEach(async () => {
    if (directory) {
      await rm(directory, {
        recursive: true,
        force: true
      });

      directory = null;
    }
  });

  it("should persist committed transactions after closing and reopening", async () => {
    directory = await mkdtemp(
      join(tmpdir(), "sephira-test-")
    );

    const databasePath = join(
      directory,
      "sephira.sqlite"
    );

    const firstManager = new NodeSqliteDatabaseManager(
      databasePath,
      defaultMigrations
    );

    await firstManager.initialize();

    const unitOfWork = firstManager.unitOfWork;
    const connection = firstManager.connection;

    await unitOfWork.execute(async () => {
      connection.run(`
            CREATE TABLE persistence_test (
                value TEXT NOT NULL
            )
        `);

      connection.run(
        "INSERT INTO persistence_test (value) VALUES (?)",
        ["Sephira"]
      );
    });

    await firstManager.close();

    const secondManager = new NodeSqliteDatabaseManager(
      databasePath,
      defaultMigrations
    );

    await secondManager.initialize();

    const result = secondManager.connection.exec(
      "SELECT value FROM persistence_test"
    );

    expect(result[0]?.values).toEqual([
      ["Sephira"]
    ]);

    await secondManager.close();
  });

  it("should expose outbox repository only after initialization", async () => {
    directory = await mkdtemp(
      join(tmpdir(), "sephira-test-")
    );

    const manager = new NodeSqliteDatabaseManager(
      join(directory, "sephira.sqlite"),
      defaultMigrations
    );

    expect(() => manager.outboxRepository).toThrow(
      "Database has not been initialized"
    );

    await manager.initialize();

    expect(manager.outboxRepository).toBeDefined();

    await manager.close();

    expect(() => manager.outboxRepository).toThrow(
      "Database has not been initialized"
    );
  });

  it("should rollback outbox events together with the transaction", async () => {
    directory = await mkdtemp(
      join(tmpdir(), "sephira-test-")
    );

    const manager = new NodeSqliteDatabaseManager(
      join(directory, "sephira.sqlite"),
      defaultMigrations
    );

    await manager.initialize();

    const event = {
      eventId: "rollback-event",
      eventType: "task.created",
      aggregateId: "task-1",
      occurredAt: "2026-01-01T10:00:00.000Z",
      version: 1,
      payload: {
        title: "Rollback test"
      }
    };

    await expect(
      manager.unitOfWork.execute(async () => {
        await manager.outboxRepository.enqueue(event);

        throw new Error("Force rollback");
      })
    ).rejects.toThrow("Force rollback");

    const result = manager.connection.exec(
      "SELECT event_id FROM outbox WHERE event_id = 'rollback-event'"
    );

    expect(result).toHaveLength(0);

    await manager.close();
  });

  it("should persist outbox events after closing and reopening", async () => {
    directory = await mkdtemp(
      join(tmpdir(), "sephira-test-")
    );

    const databasePath = join(
      directory,
      "sephira.sqlite"
    );

    const firstManager = new NodeSqliteDatabaseManager(
      databasePath,
      defaultMigrations
    );

    await firstManager.initialize();

    await firstManager.unitOfWork.execute(async () => {
      await firstManager.outboxRepository.enqueue({
        eventId: "persistent-event",
        eventType: "task.created",
        aggregateId: "task-1",
        occurredAt: "2026-01-01T10:00:00.000Z",
        version: 1,
        payload: {
          title: "Persistent task"
        }
      });
    });

    await firstManager.close();

    const secondManager = new NodeSqliteDatabaseManager(
      databasePath,
      defaultMigrations
    );

    await secondManager.initialize();

    const events = await secondManager.outboxRepository.findPending(
      new Date("2026-01-02T00:00:00.000Z"),
      10
    );

    expect(events).toHaveLength(1);
    expect(events[0]?.event.eventId).toBe("persistent-event");
    expect(events[0]?.event.payload.title).toBe("Persistent task");

    await secondManager.close();
  });

  it("should wait for initialization before closing", async () => {
    directory = await mkdtemp(
      join(tmpdir(), "sephira-test-")
    );

    const manager = new NodeSqliteDatabaseManager(
      join(directory, "sephira.sqlite"),
      defaultMigrations
    );

    const initialization = manager.initialize();
    const closing = manager.close();

    await Promise.all([
      initialization,
      closing
    ]);

    expect(() => manager.connection).toThrow(
      "Database has not been initialized"
    );

    expect(() => manager.unitOfWork).toThrow(
      "Database has not been initialized"
    );
  });

  it("should handle concurrent initialize calls", async () => {
    directory = await mkdtemp(
      join(tmpdir(), "sephira-test-")
    );

    const manager = new NodeSqliteDatabaseManager(
      join(directory, "sephira.sqlite"),
      defaultMigrations
    );

    const firstInitialize = manager.initialize();
    const secondInitialize = manager.initialize();

    await Promise.all([
      firstInitialize,
      secondInitialize
    ]);

    expect(manager.connection).toBeDefined();
    expect(manager.unitOfWork).toBeDefined();

    await manager.close();
  });

  it("should close the database even when saving fails", async () => {
    directory = await mkdtemp(
      join(tmpdir(), "sephira-test-")
    );

    const databasePath = join(
      directory,
      "sephira.sqlite"
    );

    const manager = new NodeSqliteDatabaseManager(
      databasePath,
      defaultMigrations
    );

    await manager.initialize();

    await unlink(databasePath);
    await mkdir(databasePath);

    await expect(
      manager.close()
    ).rejects.toThrow();

    expect(() => manager.connection).toThrow(
      "Database has not been initialized"
    );

    expect(() => manager.unitOfWork).toThrow(
      "Database has not been initialized"
    );

    await expect(
      manager.close()
    ).resolves.toBeUndefined();
  });

  it("waits for active transactions before closing", async () => {
    directory = await mkdtemp(
      join(tmpdir(), "sephira-test-")
    );

    const databasePath = join(directory, "sephira.sqlite");

    const manager = new NodeSqliteDatabaseManager(
      databasePath,
      defaultMigrations
    );

    await manager.initialize();

    let releaseOperation!: () => void;
    let notifyStarted!: () => void;

    const operationStarted = new Promise<void>((resolve) => {
      notifyStarted = resolve;
    });

    const operationGate = new Promise<void>((resolve) => {
      releaseOperation = resolve;
    });

    const transaction = manager.unitOfWork.execute(async () => {
      notifyStarted();

      await operationGate;

      manager.connection.run(
        `INSERT INTO entities (
                id,
                type,
                data,
                created_at,
                updated_at
            )
            VALUES (?, ?, ?, ?, ?)`,
        [
          "shutdown-task",
          "task",
          '{"title":"Shutdown task"}',
          "2026-12-16T10:00:00.000Z",
          "2026-12-16T10:00:00.000Z"
        ]
      );
    });

    await operationStarted;

    let closeCompleted = false;

    const closing = manager.close().then(() => {
      closeCompleted = true;
    });

    await Promise.resolve();

    expect(closeCompleted).toBe(false);

    await expect(
      manager.unitOfWork.execute(async () => {
        throw new Error("This transaction must not execute");
      })
    ).rejects.toThrow("Unit of work is shutting down");

    releaseOperation();

    await transaction;
    await closing;

    expect(closeCompleted).toBe(true);

    expect(() => manager.connection).toThrow(
      "Database has not been initialized"
    );

    const reopenedManager = new NodeSqliteDatabaseManager(
      databasePath,
      defaultMigrations
    );

    await reopenedManager.initialize();

    const result = reopenedManager.connection.exec(
      "SELECT id FROM entities WHERE id = 'shutdown-task'"
    );

    expect(result[0]?.values).toEqual([
      ["shutdown-task"]
    ]);

    await reopenedManager.close();
  });

  it("clears the database and unit of work after closing", async () => {
    directory = await mkdtemp(
      join(tmpdir(), "sephira-test-")
    );

    const manager = new NodeSqliteDatabaseManager(
      join(directory, "sephira.sqlite"),
      defaultMigrations
    );

    await manager.initialize();

    expect(manager.unitOfWork).toBeDefined();
    expect(manager.connection).toBeDefined();

    await manager.close();

    expect(() => manager.unitOfWork).toThrow(
      "Database has not been initialized"
    );

    expect(() => manager.connection).toThrow(
      "Database has not been initialized"
    );
  });
  it("should handle concurrent close calls", async () => {
    directory = await mkdtemp(
      join(tmpdir(), "sephira-test-")
    );

    const manager = new NodeSqliteDatabaseManager(
      join(directory, "sephira.sqlite"),
      defaultMigrations
    );

    await manager.initialize();

    const firstClose = manager.close();
    const secondClose = manager.close();

    await Promise.all([
      firstClose,
      secondClose
    ]);

    expect(() => manager.connection).toThrow(
      "Database has not been initialized"
    );

    expect(() => manager.unitOfWork).toThrow(
      "Database has not been initialized"
    );
  });

  it("does not apply the same migration twice", async () => {
    directory = await mkdtemp(join(tmpdir(), "sephira-test-"));

    const databasePath = join(directory, "sephira.sqlite");

    const manager = new NodeSqliteDatabaseManager(
      databasePath,
      defaultMigrations
    );

    await manager.initialize();

    const result = manager.connection.exec(
      "SELECT COUNT(*) FROM schema_migrations"
    );

    expect(result[0]?.values[0]?.[0]).toBe(
      defaultMigrations.length
    );

    await manager.close();

    const reopenedManager = new NodeSqliteDatabaseManager(
      databasePath,
      defaultMigrations
    );

    await reopenedManager.initialize();

    const reopenedResult = reopenedManager.connection.exec(
      "SELECT COUNT(*) FROM schema_migrations"
    );

    expect(reopenedResult[0]?.values[0]?.[0]).toBe(
      defaultMigrations.length
    );

    await reopenedManager.close();
  });
});
