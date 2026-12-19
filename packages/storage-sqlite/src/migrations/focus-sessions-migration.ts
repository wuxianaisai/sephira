import type { Migration } from "./migration.js";

export const focusSessionsMigration: Migration = {
    id: "004",
    name: "Create focus sessions table",

    up(database): void {
        database.run(`
            CREATE TABLE focus_sessions (
                id TEXT PRIMARY KEY,
                task_id TEXT,

                started_at TEXT NOT NULL,
                ended_at TEXT NOT NULL,
                duration_seconds INTEGER NOT NULL,

                FOREIGN KEY (task_id)
                    REFERENCES entities(id)
                    ON DELETE SET NULL,

                CHECK (length(trim(id)) > 0),
                CHECK (duration_seconds > 0),
                CHECK (ended_at >= started_at)
            );
        `);

        database.run(`
            CREATE INDEX idx_focus_sessions_task_id
            ON focus_sessions(task_id);
        `);

        database.run(`
            CREATE INDEX idx_focus_sessions_ended_at
            ON focus_sessions(ended_at DESC);
        `);
    }
};
