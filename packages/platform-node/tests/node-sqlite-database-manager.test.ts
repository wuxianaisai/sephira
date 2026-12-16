import { afterEach, describe, expect, it } from "vitest";

import {
  mkdtemp,
  rm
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


  it("creates a database and persists data after reopening", async () => {
    directory = await mkdtemp(join(tmpdir(), "sephira-test-"));

    const databasePath = join(directory, "sephira.sqlite");

    const firstManager = new NodeSqliteDatabaseManager(
      databasePath,
      defaultMigrations
    );

    await firstManager.initialize();

    firstManager.connection.run(
      `
        INSERT INTO entities (
          id,
          type,
          data,
          created_at,
          updated_at
        )
        VALUES (?, ?, ?, ?, ?)
      `,
      [
        "test-entity-1",
        "task",
        '{"title":"Test task"}',
        "2026-01-01T10:00:00.000Z",
        "2026-01-01T10:00:00.000Z"
      ]
    );

    await firstManager.close();

    const secondManager = new NodeSqliteDatabaseManager(
      databasePath,
      defaultMigrations
    );

    await secondManager.initialize();

    const result = secondManager.connection.exec(
      "SELECT data FROM entities WHERE id = 'test-entity-1'"
    );

    expect(result[0]?.values[0]?.[0]).toBe(
      '{"title":"Test task"}'
    );

    await secondManager.close();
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

    expect(result[0]?.values[0]?.[0]).toBe(2);

    await manager.close();

    const reopenedManager = new NodeSqliteDatabaseManager(
      databasePath,
      defaultMigrations
    );

    await reopenedManager.initialize();

    const reopenedResult = reopenedManager.connection.exec(
      "SELECT COUNT(*) FROM schema_migrations"
    );

    expect(reopenedResult[0]?.values[0]?.[0]).toBe(2);

    await reopenedManager.close();
  });
});
