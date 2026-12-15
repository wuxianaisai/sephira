import type { Database } from "sql.js";
import type { Migration } from "./migration.js";

export class MigrationRunner {
  constructor(
    private readonly database: Database,
    private readonly migrations: Migration[]
  ) {}

  run(): void {
    this.validateMigrations();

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
      this.database.run("ROLLBACK");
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