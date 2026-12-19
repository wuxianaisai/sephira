import type {
    EntityId,
    FocusSession,
    FocusSessionRepository
} from "@sephira/core";
import type { Database, SqlValue } from "sql.js";

import {
    deserializeFocusSession
} from "../serializers/focus-session-serializer.js";

export class SqliteFocusSessionRepository
    implements FocusSessionRepository {
    constructor(
        private readonly database: Database
    ) { }

    async findById(
        id: EntityId
    ): Promise<FocusSession | null> {
        const statement = this.database.prepare(
            `SELECT
                id,
                task_id,
                started_at,
                ended_at,
                duration_seconds
             FROM focus_sessions
             WHERE id = ?`
        );

        try {
            statement.bind([id]);

            if (!statement.step()) {
                return null;
            }

            return this.deserializeRow(
                statement.getAsObject()
            );
        } finally {
            statement.free();
        }
    }

    async findAll(): Promise<readonly FocusSession[]> {
        return this.query(
            `SELECT
                id,
                task_id,
                started_at,
                ended_at,
                duration_seconds
             FROM focus_sessions
             ORDER BY ended_at DESC, id ASC`
        );
    }

    async findByTaskId(
        taskId: EntityId
    ): Promise<readonly FocusSession[]> {
        return this.query(
            `SELECT
                id,
                task_id,
                started_at,
                ended_at,
                duration_seconds
             FROM focus_sessions
             WHERE task_id = ?
             ORDER BY ended_at DESC, id ASC`,
            [taskId]
        );
    }

    async save(session: FocusSession): Promise<void> {
        this.database.run(
            `INSERT INTO focus_sessions (
                id,
                task_id,
                started_at,
                ended_at,
                duration_seconds
            )
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                task_id = excluded.task_id,
                started_at = excluded.started_at,
                ended_at = excluded.ended_at,
                duration_seconds = excluded.duration_seconds`,
            [
                session.id,
                session.taskId,
                session.startedAt.toISOString(),
                session.endedAt.toISOString(),
                session.durationSeconds
            ]
        );
    }

    async delete(id: EntityId): Promise<void> {
        this.database.run(
            "DELETE FROM focus_sessions WHERE id = ?",
            [id]
        );
    }

    private async query(
        sql: string,
        parameters: SqlValue[] = []
    ): Promise<readonly FocusSession[]> {
        const statement = this.database.prepare(sql);
        const sessions: FocusSession[] = [];

        try {
            if (parameters.length > 0) {
                statement.bind(parameters);
            }

            while (statement.step()) {
                sessions.push(
                    this.deserializeRow(
                        statement.getAsObject()
                    )
                );
            }

            return sessions;
        } finally {
            statement.free();
        }
    }

    private deserializeRow(
        row: Record<string, unknown>
    ): FocusSession {
        return deserializeFocusSession(
            JSON.stringify({
                id: row.id,
                taskId: row.task_id,
                startedAt: row.started_at,
                endedAt: row.ended_at,
                durationSeconds: row.duration_seconds
            })
        );
    }
}

export function createSqliteFocusSessionRepository(
    database: Database
): SqliteFocusSessionRepository {
    return new SqliteFocusSessionRepository(database);
}
