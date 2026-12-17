import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { SqliteDatabase } from "../src/database/sqlite-database.js";
import { MigrationRunner } from "../src/migrations/migration-runner.js";
import { outboxMigration } from "../src/migrations/outbox-migration.js";

describe("OutboxMigration", () => {
    let database: SqliteDatabase;

    beforeEach(async () => {
        database = new SqliteDatabase();
        await database.initialize();
    });

    afterEach(() => {
        database.close();
    });

    function runMigration(): void {
        new MigrationRunner(
            database.connection,
            [outboxMigration]
        ).run();
    }

    it("should create outbox table", () => {
        runMigration();

        const result = database.connection.exec(`
            SELECT name
            FROM sqlite_master
            WHERE type = 'table'
              AND name = 'outbox';
        `);

        expect(result).toHaveLength(1);
    });

    it("should create all required columns", () => {
        runMigration();

        const result = database.connection.exec(`
            PRAGMA table_info(outbox);
        `);

        const columns = (result[0]?.values ?? [])
            .map((row) => String(row[1]));

        expect(columns).toEqual([
            "sequence",
            "event_id",
            "event_type",
            "aggregate_id",
            "occurred_at",
            "version",
            "payload",
            "attempts",
            "next_attempt_at",
            "last_error",
            "processed_at"
        ]);
    });

    it("should create required indexes", () => {
        runMigration();

        const result = database.connection.exec(`
            SELECT name
            FROM sqlite_master
            WHERE type = 'index'
              AND tbl_name = 'outbox'
            ORDER BY name;
        `);

        const indexes = (result[0]?.values ?? [])
            .map((row) => String(row[0]));

        expect(indexes).toContain("idx_outbox_pending");
        expect(indexes).toContain("idx_outbox_aggregate_id");
    });

    it("should reject duplicate event IDs", () => {
        runMigration();

        const insert = `
            INSERT INTO outbox (
                event_id,
                event_type,
                aggregate_id,
                occurred_at,
                version,
                payload
            )
            VALUES (?, ?, ?, ?, ?, ?);
        `;

        const values = [
            "event-1",
            "task.created",
            "task-1",
            "2026-12-17T10:00:00.000Z",
            1,
            JSON.stringify({ title: "Test" })
        ];

        database.connection.run(insert, values);

        expect(() => {
            database.connection.run(insert, values);
        }).toThrow();
    });

    it("should reject negative attempts", () => {
        runMigration();

        expect(() => {
            database.connection.run(`
                INSERT INTO outbox (
                    event_id,
                    event_type,
                    aggregate_id,
                    occurred_at,
                    version,
                    payload,
                    attempts
                )
                VALUES (
                    'event-1',
                    'task.created',
                    'task-1',
                    '2026-12-17T10:00:00.000Z',
                    1,
                    '{}',
                    -1
                );
            `);
        }).toThrow();
    });

    it("should reject invalid event versions", () => {
        runMigration();

        expect(() => {
            database.connection.run(`
                INSERT INTO outbox (
                    event_id,
                    event_type,
                    aggregate_id,
                    occurred_at,
                    version,
                    payload
                )
                VALUES (
                    'event-1',
                    'task.created',
                    'task-1',
                    '2026-12-17T10:00:00.000Z',
                    0,
                    '{}'
                );
            `);
        }).toThrow();
    });

    it("should initialize attempts to zero", () => {
        runMigration();

        database.connection.run(`
            INSERT INTO outbox (
                event_id,
                event_type,
                aggregate_id,
                occurred_at,
                version,
                payload
            )
            VALUES (
                'event-1',
                'task.created',
                'task-1',
                '2026-12-17T10:00:00.000Z',
                1,
                '{}'
            );
        `);

        const result = database.connection.exec(`
            SELECT attempts
            FROM outbox
            WHERE event_id = 'event-1';
        `);

        expect(result[0]?.values).toEqual([[0]]);
    });

    it("should not apply the migration twice", () => {
        runMigration();
        runMigration();

        const result = database.connection.exec(`
            SELECT id
            FROM schema_migrations
            WHERE id = '003';
        `);

        expect(result[0]?.values).toEqual([["003"]]);
    });
});
