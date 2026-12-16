
import type { Database } from "sql.js";

export const relationsMigration = {
    id: "002",
    name: "Create relations table",

    up(database: Database): void {
        database.run(`
      CREATE TABLE relations (
        id TEXT PRIMARY KEY,
        source_id TEXT NOT NULL,
        target_id TEXT NOT NULL,
        type TEXT NOT NULL,
        created_at TEXT NOT NULL,

        FOREIGN KEY (source_id)
          REFERENCES entities(id)
          ON DELETE CASCADE,

        FOREIGN KEY (target_id)
          REFERENCES entities(id)
          ON DELETE CASCADE,

        CHECK (source_id <> target_id),
        CHECK (length(trim(type)) > 0)
      );

      CREATE INDEX idx_relations_source_id
        ON relations(source_id);

      CREATE INDEX idx_relations_target_id
        ON relations(target_id);

      CREATE INDEX idx_relations_type
        ON relations(type);
    `);
    },
};
