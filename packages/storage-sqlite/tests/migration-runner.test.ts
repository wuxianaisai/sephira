
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

  it("should throw AggregateError when rollback also fails", () => {
    const migrationError = new Error("Migration failed");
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
      const failingMigration: Migration = {
        id: "002",
        name: "Failing migration",

        up() {
          throw migrationError;
        }
      };

      const runner = new MigrationRunner(
        database.connection,
        [failingMigration]
      );

      let caughtError: unknown;

      try {
        runner.run();
      } catch (error) {
        caughtError = error;
      }

      expect(caughtError).toBeInstanceOf(AggregateError);

      expect(caughtError).toMatchObject({
        message: "Migration failed and rollback could not be completed",
        errors: [migrationError, rollbackError]
      });
    } finally {
      runSpy.mockRestore();
    }
  });

  it("should reject migrations with empty IDs", () => {
    const migration: Migration = {
      id: "   ",
      name: "Invalid migration",
      up() { }
    };

    const runner = new MigrationRunner(
      database.connection,
      [migration]
    );

    expect(() => runner.run()).toThrow(
      "Migration ID cannot be empty"
    );

    const result = database.connection.exec(`
    SELECT name FROM sqlite_master
    WHERE type = 'table' AND name = 'schema_migrations';
  `);

    expect(result).toHaveLength(0);
  });

  it("should reject migrations with empty names", () => {
    const migration: Migration = {
      id: "001",
      name: "   ",
      up() { }
    };

    const runner = new MigrationRunner(
      database.connection,
      [migration]
    );

    expect(() => runner.run()).toThrow(
      "Migration name cannot be empty"
    );
  });

  it("should reject duplicate migration IDs", () => {
    const migrations: Migration[] = [
      {
        id: "001",
        name: "First migration",
        up() { }
      },
      {
        id: "001",
        name: "Second migration",
        up() { }
      }
    ];

    const runner = new MigrationRunner(
      database.connection,
      migrations
    );

    expect(() => runner.run()).toThrow(
      "Duplicate migration ID: 001"
    );
  });

  it("should reject databases with unknown applied migrations", () => {
    const migration: Migration = {
      id: "001",
      name: "Initial migration",

      up(db) {
        db.run(`
        CREATE TABLE test_entities (
          id TEXT PRIMARY KEY
        )
      `);
      }
    };

    new MigrationRunner(
      database.connection,
      [migration]
    ).run();

    const runner = new MigrationRunner(
      database.connection,
      []
    );

    expect(() => runner.run()).toThrow(
      "Unknown applied migration: 001"
    );
  });

  it("should apply migrations in the provided order", () => {
    const firstMigration: Migration = {
      id: "001",
      name: "Create log table",

      up(db) {
        db.run(`
        CREATE TABLE migration_log (
          value TEXT NOT NULL
        )
      `);
      }
    };

    const secondMigration: Migration = {
      id: "002",
      name: "Insert log entry",

      up(db) {
        db.run(`
        INSERT INTO migration_log (value)
        VALUES ('second')
      `);
      }
    };

    const runner = new MigrationRunner(
      database.connection,
      [firstMigration, secondMigration]
    );

    runner.run();

    const result = database.connection.exec(
      "SELECT value FROM migration_log"
    );

    expect(result[0]?.values).toEqual([
      ["second"]
    ]);
  });

  it("should not apply new migrations when unknown migrations exist", () => {
    const initialMigration: Migration = {
      id: "001",
      name: "Initial migration",

      up(db) {
        db.run(`
        CREATE TABLE initial_entities (
          id TEXT PRIMARY KEY
        )
      `);
      }
    };

    new MigrationRunner(
      database.connection,
      [initialMigration]
    ).run();

    const newMigration: Migration = {
      id: "002",
      name: "New migration",

      up(db) {
        db.run(`
        CREATE TABLE new_entities (
          id TEXT PRIMARY KEY
        )
      `);
      }
    };

    const runner = new MigrationRunner(
      database.connection,
      [newMigration]
    );

    expect(() => runner.run()).toThrow(
      "Unknown applied migration: 001"
    );

    const result = database.connection.exec(`
    SELECT name
    FROM sqlite_master
    WHERE type = 'table'
      AND name = 'new_entities';
  `);

    expect(result).toHaveLength(0);
  });

  it("should preserve successful migrations when a later migration fails", () => {
    const migrations: Migration[] = [
      {
        id: "001",
        name: "Create initial entities",

        up(db) {
          db.run(`
          CREATE TABLE initial_entities (
            id TEXT PRIMARY KEY
          )
        `);
        }
      },
      {
        id: "002",
        name: "Create additional entities",

        up(db) {
          db.run(`
          CREATE TABLE additional_entities (
            id TEXT PRIMARY KEY
          )
        `);

          throw new Error("Migration failed");
        }
      }
    ];

    const runner = new MigrationRunner(
      database.connection,
      migrations
    );

    expect(() => runner.run()).toThrow("Migration failed");

    const tables = database.connection.exec(`
    SELECT name
    FROM sqlite_master
    WHERE type = 'table'
      AND name IN (
        'initial_entities',
        'additional_entities'
      )
    ORDER BY name;
  `);

    expect(tables[0]?.values).toEqual([
      ["initial_entities"]
    ]);

    const appliedMigrations = database.connection.exec(`
    SELECT id
    FROM schema_migrations
    ORDER BY id;
  `);

    expect(appliedMigrations[0]?.values).toEqual([
      ["001"]
    ]);
  });

  it("should reject migrations with changed names", () => {
    const initialMigration: Migration = {
      id: "001",
      name: "Initial migration",

      up(db) {
        db.run(`
        CREATE TABLE test_entities (
          id TEXT PRIMARY KEY
        )
      `);
      }
    };

    new MigrationRunner(
      database.connection,
      [initialMigration]
    ).run();

    const renamedMigration: Migration = {
      id: "001",
      name: "Renamed initial migration",

      up() {
        throw new Error("Migration should not run again");
      }
    };

    const runner = new MigrationRunner(
      database.connection,
      [renamedMigration]
    );

    expect(() => runner.run()).toThrow(
      "Migration name mismatch for 001"
    );
  });

  it("should not apply new migrations when an applied migration name changes", () => {
    const initialMigration: Migration = {
      id: "001",
      name: "Initial migration",

      up(db) {
        db.run(`
        CREATE TABLE initial_entities (
          id TEXT PRIMARY KEY
        )
      `);
      }
    };

    new MigrationRunner(
      database.connection,
      [initialMigration]
    ).run();

    const migrations: Migration[] = [
      {
        id: "001",
        name: "Renamed initial migration",

        up() {
          throw new Error("Migration should not run again");
        }
      },
      {
        id: "002",
        name: "New migration",

        up(db) {
          db.run(`
          CREATE TABLE new_entities (
            id TEXT PRIMARY KEY
          )
        `);
        }
      }
    ];

    const runner = new MigrationRunner(
      database.connection,
      migrations
    );

    expect(() => runner.run()).toThrow(
      "Migration name mismatch for 001"
    );

    const tables = database.connection.exec(`
    SELECT name
    FROM sqlite_master
    WHERE type = 'table'
      AND name IN (
        'initial_entities',
        'new_entities'
      )
    ORDER BY name;
  `);

    expect(tables[0]?.values).toEqual([
      ["initial_entities"]
    ]);

    const appliedMigrations = database.connection.exec(`
    SELECT id, name
    FROM schema_migrations;
  `);

    expect(appliedMigrations[0]?.values).toEqual([
      ["001", "Initial migration"]
    ]);
  });

  it("should reject schema_migrations table without name column", () => {
    database.connection.run(`
    CREATE TABLE schema_migrations (
      id TEXT PRIMARY KEY
    )
  `);

    const migration: Migration = {
      id: "001",
      name: "Initial migration",

      up() {
        throw new Error("Migration should not run");
      }
    };

    const runner = new MigrationRunner(
      database.connection,
      [migration]
    );

    expect(() => runner.run()).toThrow(
      "Invalid schema_migrations table: missing column name"
    );
  });

  it("should reject schema_migrations table without id column", () => {
    database.connection.run(`
    CREATE TABLE schema_migrations (
      name TEXT NOT NULL
    )
  `);

    const migration: Migration = {
      id: "001",
      name: "Initial migration",

      up() {
        throw new Error("Migration should not run");
      }
    };

    const runner = new MigrationRunner(
      database.connection,
      [migration]
    );

    expect(() => runner.run()).toThrow(
      "Invalid schema_migrations table: missing column id"
    );
  });

  it("should resume migrations after a failed migration", () => {
    let attempts = 0;

    const migrations: Migration[] = [
      {
        id: "001",
        name: "Create initial entities",

        up(db) {
          db.run(`
          CREATE TABLE initial_entities (
            id TEXT PRIMARY KEY
          )
        `);
        }
      },
      {
        id: "002",
        name: "Create additional entities",

        up(db) {
          attempts++;

          if (attempts === 1) {
            throw new Error("Temporary migration failure");
          }

          db.run(`
          CREATE TABLE additional_entities (
            id TEXT PRIMARY KEY
          )
        `);
        }
      }
    ];

    const runner = new MigrationRunner(
      database.connection,
      migrations
    );

    expect(() => runner.run()).toThrow(
      "Temporary migration failure"
    );

    expect(attempts).toBe(1);

    runner.run();

    expect(attempts).toBe(2);

    const appliedMigrations = database.connection.exec(`
    SELECT id
    FROM schema_migrations
    ORDER BY id;
  `);

    expect(appliedMigrations[0]?.values).toEqual([
      ["001"],
      ["002"]
    ]);

    const tables = database.connection.exec(`
    SELECT name
    FROM sqlite_master
    WHERE type = 'table'
      AND name IN (
        'initial_entities',
        'additional_entities'
      )
    ORDER BY name;
  `);

    expect(tables[0]?.values).toEqual([
      ["additional_entities"],
      ["initial_entities"]
    ]);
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
