import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it
} from "vitest";

import type { SerializedDomainEvent } from "@sephira/core";

import { SqliteDatabase } from "../src/database/sqlite-database.js";
import { MigrationRunner } from "../src/migrations/migration-runner.js";
import { defaultMigrations } from "../src/migrations/index.js";
import {
    SqliteOutboxRepository
} from "../src/repositories/sqlite-outbox-repository.js";

describe("SqliteOutboxRepository", () => {
    let database: SqliteDatabase;
    let repository: SqliteOutboxRepository;

    const now = new Date("2026-01-01T10:00:00.000Z");

    function createEvent(
        eventId: string,
        occurredAt = now.toISOString()
    ): SerializedDomainEvent {
        return {
            eventId,
            eventType: "task.created",
            aggregateId: "task-1",
            occurredAt,
            version: 1,
            payload: {
                title: "Test task",
                status: "todo"
            }
        };
    }

    beforeEach(async () => {
        database = new SqliteDatabase();

        await database.initialize();

        new MigrationRunner(
            database.connection,
            defaultMigrations
        ).run();

        repository = new SqliteOutboxRepository(
            database.connection
        );
    });

    afterEach(() => {
        database.close();
    });

    it("should enqueue and restore an event", async () => {
        const event = createEvent("event-1");

        await repository.enqueue(event);

        const messages = await repository.findPending(
            now,
            10
        );

        expect(messages).toHaveLength(1);
        expect(messages[0]?.event).toEqual(event);
        expect(messages[0]?.attempts).toBe(0);
        expect(messages[0]?.lastError).toBeNull();
        expect(messages[0]?.processedAt).toBeNull();
        expect(messages[0]?.nextAttemptAt.toISOString())
            .toBe(event.occurredAt);
    });

    it("should preserve payload when restoring an event", async () => {
        const event: SerializedDomainEvent = {
            eventId: "event-payload",
            eventType: "project.updated",
            aggregateId: "project-1",
            occurredAt: now.toISOString(),
            version: 1,
            payload: {
                name: "Project",
                description: null,
                nested: {
                    enabled: true,
                    count: 5
                },
                tags: ["work", "important"]
            }
        };

        await repository.enqueue(event);

        const messages = await repository.findPending(
            now,
            10
        );

        expect(messages[0]?.event.payload).toEqual(
            event.payload
        );
    });

    it("should reject duplicate event IDs", async () => {
        const event = createEvent("event-duplicate");

        await repository.enqueue(event);

        await expect(
            repository.enqueue(event)
        ).rejects.toThrow();
    });

    it("should return pending events in insertion order", async () => {
        await repository.enqueue(createEvent("event-1"));
        await repository.enqueue(createEvent("event-2"));
        await repository.enqueue(createEvent("event-3"));

        const messages = await repository.findPending(
            now,
            10
        );

        expect(
            messages.map(message => message.event.eventId)
        ).toEqual([
            "event-1",
            "event-2",
            "event-3"
        ]);
    });

    it("should not use occurredAt for ordering", async () => {
        await repository.enqueue(
            createEvent(
                "event-1",
                "2026-01-01T12:00:00.000Z"
            )
        );

        await repository.enqueue(
            createEvent(
                "event-2",
                "2026-01-01T09:00:00.000Z"
            )
        );

        const messages = await repository.findPending(
            new Date("2026-01-01T13:00:00.000Z"),
            10
        );

        expect(
            messages.map(message => message.event.eventId)
        ).toEqual([
            "event-1",
            "event-2"
        ]);
    });

    it("should exclude events scheduled for the future", async () => {
        await repository.enqueue(
            createEvent(
                "event-past",
                "2026-01-01T09:00:00.000Z"
            )
        );

        await repository.enqueue(
            createEvent(
                "event-future",
                "2026-01-01T11:00:00.000Z"
            )
        );

        const messages = await repository.findPending(
            now,
            10
        );

        expect(messages).toHaveLength(1);
        expect(messages[0]?.event.eventId).toBe(
            "event-past"
        );
    });

    it("should respect the result limit", async () => {
        await repository.enqueue(createEvent("event-1"));
        await repository.enqueue(createEvent("event-2"));
        await repository.enqueue(createEvent("event-3"));

        const messages = await repository.findPending(
            now,
            2
        );

        expect(messages).toHaveLength(2);
        expect(
            messages.map(message => message.event.eventId)
        ).toEqual([
            "event-1",
            "event-2"
        ]);
    });

    it("should return an empty array when no events are pending", async () => {
        const messages = await repository.findPending(
            now,
            10
        );

        expect(messages).toEqual([]);
    });

    it("should reject an invalid limit", async () => {
        await expect(
            repository.findPending(now, 0)
        ).rejects.toThrow();

        await expect(
            repository.findPending(now, -1)
        ).rejects.toThrow();

        await expect(
            repository.findPending(now, 1.5)
        ).rejects.toThrow();
    });

    it("should reject an invalid current date", async () => {
        await expect(
            repository.findPending(
                new Date("invalid"),
                10
            )
        ).rejects.toThrow();
    });

    it("should mark an event as processed", async () => {
        await repository.enqueue(
            createEvent("event-processed")
        );

        await repository.markAsProcessed(
            "event-processed",
            now
        );

        const messages = await repository.findPending(
            now,
            10
        );

        expect(messages).toHaveLength(0);
    });

    it("should persist processedAt", async () => {
        await repository.enqueue(
            createEvent("event-processed-date")
        );

        const processedAt = new Date(
            "2026-01-01T10:05:00.000Z"
        );

        await repository.markAsProcessed(
            "event-processed-date",
            processedAt
        );

        const statement = database.connection.prepare(
            "SELECT processed_at FROM outbox WHERE event_id = ?"
        );

        try {
            statement.bind(["event-processed-date"]);

            expect(statement.step()).toBe(true);

            expect(
                statement.getAsObject().processed_at
            ).toBe(processedAt.toISOString());
        } finally {
            statement.free();
        }
    });

    it("should reject marking a missing event as processed", async () => {
        await expect(
            repository.markAsProcessed(
                "missing-event",
                now
            )
        ).rejects.toThrow();
    });

    it("should reject marking an already processed event", async () => {
        await repository.enqueue(
            createEvent("event-already-processed")
        );

        await repository.markAsProcessed(
            "event-already-processed",
            now
        );

        await expect(
            repository.markAsProcessed(
                "event-already-processed",
                now
            )
        ).rejects.toThrow();
    });

    it("should record a failure and increment attempts", async () => {
        await repository.enqueue(
            createEvent("event-failure")
        );

        const nextAttemptAt = new Date(
            "2026-01-01T10:05:00.000Z"
        );

        await repository.recordFailure({
            eventId: "event-failure",
            error: "Temporary error",
            nextAttemptAt
        });

        const statement = database.connection.prepare(
            `SELECT attempts, last_error, next_attempt_at
             FROM outbox
             WHERE event_id = ?`
        );

        try {
            statement.bind(["event-failure"]);

            expect(statement.step()).toBe(true);

            const row = statement.getAsObject();

            expect(row.attempts).toBe(1);
            expect(row.last_error).toBe("Temporary error");
            expect(row.next_attempt_at).toBe(
                nextAttemptAt.toISOString()
            );
        } finally {
            statement.free();
        }
    });

    it("should increment attempts on repeated failures", async () => {
        await repository.enqueue(
            createEvent("event-repeated-failure")
        );

        await repository.recordFailure({
            eventId: "event-repeated-failure",
            error: "First error",
            nextAttemptAt: new Date(
                "2026-01-01T10:05:00.000Z"
            )
        });

        await repository.recordFailure({
            eventId: "event-repeated-failure",
            error: "Second error",
            nextAttemptAt: new Date(
                "2026-01-01T10:10:00.000Z"
            )
        });

        const statement = database.connection.prepare(
            `SELECT attempts, last_error
             FROM outbox
             WHERE event_id = ?`
        );

        try {
            statement.bind([
                "event-repeated-failure"
            ]);

            expect(statement.step()).toBe(true);

            const row = statement.getAsObject();

            expect(row.attempts).toBe(2);
            expect(row.last_error).toBe("Second error");
        } finally {
            statement.free();
        }
    });

    it("should not return an event before its retry time", async () => {
        await repository.enqueue(
            createEvent("event-retry-time")
        );

        const nextAttemptAt = new Date(
            "2026-01-01T10:05:00.000Z"
        );

        await repository.recordFailure({
            eventId: "event-retry-time",
            error: "Temporary error",
            nextAttemptAt
        });

        const beforeRetry = await repository.findPending(
            now,
            10
        );

        expect(beforeRetry).toHaveLength(0);

        const afterRetry = await repository.findPending(
            nextAttemptAt,
            10
        );

        expect(afterRetry).toHaveLength(1);
        expect(afterRetry[0]?.attempts).toBe(1);
        expect(afterRetry[0]?.lastError).toBe(
            "Temporary error"
        );
    });

    it("should reject recording failure for a missing event", async () => {
        await expect(
            repository.recordFailure({
                eventId: "missing-event",
                error: "Error",
                nextAttemptAt: now
            })
        ).rejects.toThrow();
    });

    it("should reject recording failure for a processed event", async () => {
        await repository.enqueue(
            createEvent("event-processed-failure")
        );

        await repository.markAsProcessed(
            "event-processed-failure",
            now
        );

        await expect(
            repository.recordFailure({
                eventId: "event-processed-failure",
                error: "Error",
                nextAttemptAt: now
            })
        ).rejects.toThrow();
    });

    it("should reject an event with an empty ID", async () => {
        await expect(
            repository.enqueue(createEvent(" "))
        ).rejects.toThrow();
    });

    it("should reject an event with an empty type", async () => {
        await expect(
            repository.enqueue({
                ...createEvent("event-invalid-type"),
                eventType: " "
            })
        ).rejects.toThrow();
    });

    it("should reject an event with an empty aggregate ID", async () => {
        await expect(
            repository.enqueue({
                ...createEvent("event-invalid-aggregate"),
                aggregateId: ""
            })
        ).rejects.toThrow();
    });

    it("should reject an event with an invalid date", async () => {
        await expect(
            repository.enqueue(
                createEvent(
                    "event-invalid-date",
                    "not-a-date"
                )
            )
        ).rejects.toThrow();
    });

    it("should reject a non-canonical event date", async () => {
        await expect(
            repository.enqueue(
                createEvent(
                    "event-non-canonical-date",
                    "2026-01-01T10:00:00Z"
                )
            )
        ).rejects.toThrow();
    });

    it("should reject an invalid event version", async () => {
        await expect(
            repository.enqueue({
                ...createEvent("event-invalid-version"),
                version: 0
            })
        ).rejects.toThrow();
    });

    it("should reject an invalid payload", async () => {
        await expect(
            repository.enqueue({
                ...createEvent("event-invalid-payload"),
                payload: null as unknown as Readonly<
                    Record<string, unknown>
                >
            })
        ).rejects.toThrow();
    });

    it("should reject an invalid failure date", async () => {
        await repository.enqueue(
            createEvent("event-invalid-retry-date")
        );

        await expect(
            repository.recordFailure({
                eventId: "event-invalid-retry-date",
                error: "Error",
                nextAttemptAt: new Date("invalid")
            })
        ).rejects.toThrow();
    });

    it("should reject an empty failure error", async () => {
        await repository.enqueue(
            createEvent("event-empty-error")
        );

        await expect(
            repository.recordFailure({
                eventId: "event-empty-error",
                error: " ",
                nextAttemptAt: now
            })
        ).rejects.toThrow();
    });

    it("should reject an empty event ID when marking as processed", async () => {
        await expect(
            repository.markAsProcessed(" ", now)
        ).rejects.toThrow();
    });

    it("should reject an invalid processed date", async () => {
        await repository.enqueue(
            createEvent("event-invalid-processed-date")
        );

        await expect(
            repository.markAsProcessed(
                "event-invalid-processed-date",
                new Date("invalid")
            )
        ).rejects.toThrow();
    });

    it("should reject malformed payload JSON when reading", async () => {
        await repository.enqueue(
            createEvent("event-corrupt-payload")
        );

        database.connection.run(
            `UPDATE outbox
             SET payload = ?
             WHERE event_id = ?`,
            [
                "{invalid-json",
                "event-corrupt-payload"
            ]
        );

        await expect(
            repository.findPending(now, 10)
        ).rejects.toThrow(
            "Invalid outbox payload JSON"
        );
    });

    it("should reject a non-object payload when reading", async () => {
        await repository.enqueue(
            createEvent("event-array-payload")
        );

        database.connection.run(
            `UPDATE outbox
             SET payload = ?
             WHERE event_id = ?`,
            [
                JSON.stringify(["invalid"]),
                "event-array-payload"
            ]
        );

        await expect(
            repository.findPending(now, 10)
        ).rejects.toThrow(
            "Invalid outbox payload"
        );
    });

    it("should reject a malformed stored date when reading", async () => {
        await repository.enqueue(
            createEvent("event-corrupt-date")
        );

        database.connection.run(
            `UPDATE outbox
             SET next_attempt_at = ?
             WHERE event_id = ?`,
            [
                "invalid-date",
                "event-corrupt-date"
            ]
        );

        await expect(
            repository.findPending(now, 10)
        ).rejects.toThrow(
            "Invalid nextAttemptAt"
        );
    });

    it("should restore events after reopening the database", async () => {
        await repository.enqueue(
            createEvent("event-persisted")
        );

        const exported = database.export();

        database.close();

        database = new SqliteDatabase();

        await database.initialize(exported);

        repository = new SqliteOutboxRepository(
            database.connection
        );

        const messages = await repository.findPending(
            now,
            10
        );

        expect(messages).toHaveLength(1);
        expect(messages[0]?.event.eventId).toBe(
            "event-persisted"
        );
    });
});
