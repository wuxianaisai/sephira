
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { SqliteDatabase } from "../src/database/sqlite-database.js";
import { MigrationRunner } from "../src/migrations/migration-runner.js";
import { initialSchemaMigration } from "../src/migrations/001-initial-schema.js";
import type { Migration } from "../src/migrations/migration.js";

describe("MigrationRunner", () => {
  let database: SqliteDatabase;

  beforeEach(async () => {
    database = new SqliteDatabase();
    await database.initialize();
  });

  afterEach(() => {
    database.close();
  });

  it("should create entities table", () => {
    const runner = new MigrationRunner(
      database.connection,
      [initialSchemaMigration]
    );

    runner.run();

    const result = database.connection.exec(`
      SELECT name FROM sqlite_master
      WHERE type = 'table' AND name = 'entities';
    `);

    expect(result).toHaveLength(1);
  });

  it("should not apply the same migration twice", () => {
    const runner = new MigrationRunner(
      database.connection,
      [initialSchemaMigration]
    );

    runner.run();
    runner.run();

    const result = database.connection.exec(`
      SELECT id FROM schema_migrations;
    `);

    expect(result[0]?.values).toHaveLength(1);
  });

  it("should rollback a failed migration", () => {
    const failingMigration: Migration = {
      id: "002",
      name: "Failing migration",

      up(db) {
        db.run("CREATE TABLE temporary_table (id TEXT)");
        throw new Error("Migration failed");
      }
    };

    const runner = new MigrationRunner(
      database.connection,
      [failingMigration]
    );

    expect(() => runner.run()).toThrow("Migration failed");

    const tableResult = database.connection.exec(`
      SELECT name FROM sqlite_master
      WHERE type = 'table' AND name = 'temporary_table';
    `);

    expect(tableResult).toHaveLength(0);

    const migrationResult = database.connection.exec(`
      SELECT id FROM schema_migrations WHERE id = '002';
    `);

    expect(migrationResult).toHaveLength(0);
  });
});
