
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SqliteDatabase } from "../src/database/sqlite-database.js";
import { MigrationRunner } from "../src/migrations/migration-runner.js";
import { initialSchemaMigration } from "../src/migrations/001-initial-schema.js";
import { SqliteUnitOfWork } from "../src/transactions/sqlite-unit-of-work.js";

describe("SqliteUnitOfWork", () => {
  let database: SqliteDatabase;
  let unitOfWork: SqliteUnitOfWork;

  beforeEach(async () => {
    database = new SqliteDatabase();
    await database.initialize();

    new MigrationRunner(
      database.connection,
      [initialSchemaMigration]
    ).run();

    unitOfWork = new SqliteUnitOfWork(database.connection);
  });

  afterEach(() => {
    database.close();
  });

  it("should wait for active transactions before shutdown", async () => {
    let releaseOperation!: () => void;
    let notifyStarted!: () => void;

    const operationStarted = new Promise<void>((resolve) => {
      notifyStarted = resolve;
    });

    const operationGate = new Promise<void>((resolve) => {
      releaseOperation = resolve;
    });

    const transaction = unitOfWork.execute(async () => {
      notifyStarted();

      await operationGate;

      database.connection.run(
        `INSERT INTO entities
              (id, type, data, created_at, updated_at)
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

    let shutdownCompleted = false;

    const shutdown = unitOfWork.shutdown().then(() => {
      shutdownCompleted = true;
    });

    await Promise.resolve();

    expect(shutdownCompleted).toBe(false);

    await expect(
      unitOfWork.execute(async () => {
        throw new Error("This operation must not execute");
      })
    ).rejects.toThrow("Unit of work is shutting down");

    releaseOperation();

    await transaction;
    await shutdown;

    expect(shutdownCompleted).toBe(true);

    const result = database.connection.exec(
      "SELECT id FROM entities"
    );

    expect(result[0]?.values).toEqual([
      ["shutdown-task"]
    ]);
  });

  it("should execute the next transaction after a failed transaction", async () => {
    await expect(
      unitOfWork.execute(async () => {
        database.connection.run(
          `INSERT INTO entities
                  (id, type, data, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?)`,
          [
            "failed-task",
            "task",
            '{"title":"Failed task"}',
            "2026-12-16T10:00:00.000Z",
            "2026-12-16T10:00:00.000Z"
          ]
        );

        throw new Error("Expected failure");
      })
    ).rejects.toThrow("Expected failure");

    await unitOfWork.execute(async () => {
      database.connection.run(
        `INSERT INTO entities
              (id, type, data, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?)`,
        [
          "successful-task",
          "task",
          '{"title":"Successful task"}',
          "2026-12-16T10:00:00.000Z",
          "2026-12-16T10:00:00.000Z"
        ]
      );
    });

    const result = database.connection.exec(
      "SELECT id FROM entities"
    );

    expect(result[0]?.values).toEqual([
      ["successful-task"]
    ]);
  });

  it("should throw AggregateError when rollback also fails", async () => {
    const operationError = new Error("Operation failed");
    const rollbackError = new Error("Rollback failed");

    const originalRun = database.connection.run.bind(
      database.connection
    );

    const runSpy = vi.spyOn(database.connection, "run");

    runSpy.mockImplementation((sql, params) => {
      if (sql === "ROLLBACK") {
        throw rollbackError;
      }

      return originalRun(sql, params);
    });

    try {
      let caughtError: unknown;

      try {
        await unitOfWork.execute(async () => {
          throw operationError;
        });
      } catch (error) {
        caughtError = error;
      }

      expect(caughtError).toBeInstanceOf(AggregateError);

      expect(caughtError).toMatchObject({
        message: "Transaction failed and rollback could not be completed",
        errors: [operationError, rollbackError]
      });
    } finally {
      runSpy.mockRestore();
    }
  });

  it("should execute the next transaction after a failed commit callback", async () => {
    let shouldFail = true;

    const failingUnitOfWork = new SqliteUnitOfWork(
      database.connection,
      async () => {
        if (shouldFail) {
          shouldFail = false;
          throw new Error("Persistence failed");
        }
      }
    );

    await expect(
      failingUnitOfWork.execute(async () => {
        database.connection.run(
          `INSERT INTO entities
                    (id, type, data, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?)`,
          [
            "first-task",
            "task",
            '{"title":"First task"}',
            "2026-12-17T10:00:00.000Z",
            "2026-12-17T10:00:00.000Z"
          ]
        );
      })
    ).rejects.toThrow("Persistence failed");

    const firstResult = database.connection.exec(
      "SELECT id FROM entities"
    );

    expect(firstResult[0]?.values).toEqual([
      ["first-task"]
    ]);

    await failingUnitOfWork.execute(async () => {
      database.connection.run(
        `INSERT INTO entities
                (id, type, data, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?)`,
        [
          "second-task",
          "task",
          '{"title":"Second task"}',
          "2026-12-17T10:01:00.000Z",
          "2026-12-17T10:01:00.000Z"
        ]
      );
    });

    const finalResult = database.connection.exec(
      "SELECT id FROM entities ORDER BY id"
    );

    expect(finalResult[0]?.values).toEqual([
      ["first-task"],
      ["second-task"]
    ]);
  });


  it("should commit successful operations", async () => {
    await unitOfWork.execute(async () => {
      database.connection.run(
        `INSERT INTO entities
          (id, type, data, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)`,
        [
          "task-1",
          "task",
          '{"title":"First task"}',
          "2026-12-15T10:00:00.000Z",
          "2026-12-15T10:00:00.000Z"
        ]
      );
    });

    const result = database.connection.exec(
      "SELECT id FROM entities"
    );

    expect(result[0]?.values).toEqual([["task-1"]]);
  });

  it("should rollback failed operations", async () => {
    await expect(
      unitOfWork.execute(async () => {
        database.connection.run(
          `INSERT INTO entities
            (id, type, data, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?)`,
          [
            "task-1",
            "task",
            '{"title":"First task"}',
            "2026-12-15T10:00:00.000Z",
            "2026-12-15T10:00:00.000Z"
          ]
        );

        throw new Error("Something went wrong");
      })
    ).rejects.toThrow("Something went wrong");

    const result = database.connection.exec(
      "SELECT id FROM entities"
    );

    expect(result).toHaveLength(0);
  });

  it("should execute transactions sequentially", async () => {
    const executionOrder: number[] = [];

    await Promise.all([
      unitOfWork.execute(async () => {
        executionOrder.push(1);
        await Promise.resolve();
        executionOrder.push(2);
      }),

      unitOfWork.execute(async () => {
        executionOrder.push(3);
        await Promise.resolve();
        executionOrder.push(4);
      })
    ]);

    expect(executionOrder).toEqual([1, 2, 3, 4]);
  });
});
