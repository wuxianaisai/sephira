import type { Migration } from "./migration.js";

export const outboxMigration: Migration = {
    id: "003",
    name: "Create outbox table",

    up(database): void {
        database.run(`
            CREATE TABLE outbox (
                sequence INTEGER PRIMARY KEY AUTOINCREMENT,

                event_id TEXT NOT NULL UNIQUE,
                event_type TEXT NOT NULL,
                aggregate_id TEXT NOT NULL,

                occurred_at TEXT NOT NULL,
                version INTEGER NOT NULL,
                payload TEXT NOT NULL,

                attempts INTEGER NOT NULL DEFAULT 0,
                next_attempt_at TEXT NOT NULL
                    DEFAULT '1970-01-01T00:00:00.000Z',

                last_error TEXT,
                processed_at TEXT,

                CHECK (length(trim(event_id)) > 0),
                CHECK (length(trim(event_type)) > 0),
                CHECK (length(trim(aggregate_id)) > 0),
                CHECK (version > 0),
                CHECK (attempts >= 0)
            );
        `);

        database.run(`
            CREATE INDEX idx_outbox_pending
            ON outbox(next_attempt_at, sequence)
            WHERE processed_at IS NULL;
        `);

        database.run(`
            CREATE INDEX idx_outbox_aggregate_id
            ON outbox(aggregate_id, sequence);
        `);
    }
};
