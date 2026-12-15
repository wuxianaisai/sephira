import type { Database } from "sql.js";
import type { Migration } from "./migration.js";

export const initialSchemaMigration: Migration = {
  id: "001",
  name: "Initial schema",

  up(database: Database): void {
    database.run(`
      CREATE TABLE entities (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        data TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);

    database.run(`
      CREATE INDEX idx_entities_type
      ON entities(type);
    `);
  }
};