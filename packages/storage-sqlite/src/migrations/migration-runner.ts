import type { Database } from "sql.js";
import type { Migration } from "./migration.js";

export class MigrationRunner {
  constructor(
    private readonly database: Database,
    private readonly migrations: readonly Migration[]
  ) { }

  run(): void {
    this.validateMigrations();
    this.validateAppliedMigrations();

    this.database.run(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    for (const migration of this.migrations) {
      this.applyMigration(migration);
    }
  }

  private validateAppliedMigrations(): void {
    const tableExists = this.database.exec(`
    SELECT name
    FROM sqlite_master
    WHERE type = 'table'
      AND name = 'schema_migrations';
  `);

    if (tableExists.length === 0) {
      return;
    }

    const columns = this.database.exec(`
    PRAGMA table_info(schema_migrations);
  `);

    const columnNames = new Set(
      (columns[0]?.values ?? []).map((row) => String(row[1]))
    );

    for (const requiredColumn of ["id", "name"]) {
      if (!columnNames.has(requiredColumn)) {
        throw new Error(
          `Invalid schema_migrations table: missing column ${requiredColumn}`
        );
      }
    }

    const result = this.database.exec(`
    SELECT id, name
    FROM schema_migrations;
  `);

    const knownMigrations = new Map(
      this.migrations.map((migration) => [
        migration.id,
        migration.name
      ])
    );

    for (const row of result[0]?.values ?? []) {
      const appliedId = String(row[0]);
      const appliedName = String(row[1]);

      const knownName = knownMigrations.get(appliedId);

      if (knownName === undefined) {
        throw new Error(
          `Unknown applied migration: ${appliedId}`
        );
      }

      if (knownName !== appliedName) {
        throw new Error(
          `Migration name mismatch for ${appliedId}`
        );
      }
    }
  }

  private applyMigration(migration: Migration): void {
    const statement = this.database.prepare(
      "SELECT id FROM schema_migrations WHERE id = ?"
    );

    let alreadyApplied: boolean;

    try {
      statement.bind([migration.id]);
      alreadyApplied = statement.step();
    } finally {
      statement.free();
    }

    if (alreadyApplied) {
      return;
    }

    this.database.run("BEGIN TRANSACTION");

    try {
      migration.up(this.database);

      this.database.run(
        "INSERT INTO schema_migrations (id, name) VALUES (?, ?)",
        [migration.id, migration.name]
      );

      this.database.run("COMMIT");
    } catch (error) {
      try {
        this.database.run("ROLLBACK");
      } catch (rollbackError) {
        throw new AggregateError(
          [error, rollbackError],
          "Migration failed and rollback could not be completed"
        );
      }

      throw error;
    }
  }

  private validateMigrations(): void {
    const ids = new Set<string>();

    for (const migration of this.migrations) {
      if (!migration.id.trim()) {
        throw new Error("Migration ID cannot be empty");
      }

      if (!migration.name.trim()) {
        throw new Error("Migration name cannot be empty");
      }

      if (ids.has(migration.id)) {
        throw new Error(`Duplicate migration ID: ${migration.id}`);
      }

      ids.add(migration.id);
    }
  }
}