import { afterEach, describe, expect, it } from "vitest";

import {
  mkdtemp,
  rm
} from "node:fs/promises";

import { tmpdir } from "node:os";
import { join } from "node:path";

import { NodeSqliteDatabaseManager } from "../src/database/node-sqlite-database-manager.js";

import { initialSchemaMigration } from "@sephira/storage-sqlite";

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

  it("creates a database and persists data after reopening", async () => {
    directory = await mkdtemp(join(tmpdir(), "sephira-test-"));

    const databasePath = join(directory, "sephira.sqlite");

    const firstManager = new NodeSqliteDatabaseManager(
      databasePath,
      [initialSchemaMigration]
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
      [initialSchemaMigration]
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
      [initialSchemaMigration]
    );

    await manager.initialize();

    const result = manager.connection.exec(
      "SELECT COUNT(*) FROM schema_migrations"
    );

    expect(result[0]?.values[0]?.[0]).toBe(1);

    await manager.close();

    const reopenedManager = new NodeSqliteDatabaseManager(
      databasePath,
      [initialSchemaMigration]
    );

    await reopenedManager.initialize();

    const reopenedResult = reopenedManager.connection.exec(
      "SELECT COUNT(*) FROM schema_migrations"
    );

    expect(reopenedResult[0]?.values[0]?.[0]).toBe(1);

    await reopenedManager.close();
  });
});
