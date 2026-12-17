import {
    NotFoundError,
    ValidationError
} from "@sephira/core";

import type {
    OutboxMessage,
    OutboxRepository,
    RecordOutboxFailureInput,
    SerializedDomainEvent
} from "@sephira/core";

import type { Database } from "sql.js";

interface OutboxRow {
    event_id: string;
    event_type: string;
    aggregate_id: string;
    occurred_at: string;
    version: number;
    payload: string;
    attempts: number;
    next_attempt_at: string;
    last_error: string | null;
    processed_at: string | null;
}

function assertNonEmptyString(
    value: unknown,
    field: string
): asserts value is string {
    if (
        typeof value !== "string" ||
        value.trim().length === 0
    ) {
        throw new ValidationError(
            `${field} must be a non-empty string`
        );
    }
}

function assertValidDate(
    value: Date,
    field: string
): void {
    if (
        !(value instanceof Date) ||
        Number.isNaN(value.getTime())
    ) {
        throw new ValidationError(
            `${field} must be a valid Date`
        );
    }
}

function parseCanonicalDate(
    value: string,
    field: string
): Date {
    const date = new Date(value);

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString() !== value
    ) {
        throw new Error(
            `Invalid ${field} stored in outbox`
        );
    }

    return date;
}

function serializePayload(
    payload: Readonly<Record<string, unknown>>
): string {
    if (
        typeof payload !== "object" ||
        payload === null ||
        Array.isArray(payload)
    ) {
        throw new ValidationError(
            "Event payload must be an object"
        );
    }

    let serialized: string | undefined;

    try {
        serialized = JSON.stringify(payload);
    } catch {
        throw new ValidationError(
            "Event payload must be JSON serializable"
        );
    }

    if (serialized === undefined) {
        throw new ValidationError(
            "Event payload must be JSON serializable"
        );
    }

    return serialized;
}

function deserializePayload(
    json: string
): Readonly<Record<string, unknown>> {
    let payload: unknown;

    try {
        payload = JSON.parse(json);
    } catch {
        throw new Error(
            "Invalid outbox payload JSON"
        );
    }

    if (
        typeof payload !== "object" ||
        payload === null ||
        Array.isArray(payload)
    ) {
        throw new Error(
            "Invalid outbox payload: expected an object"
        );
    }

    return payload as Readonly<Record<string, unknown>>;
}

function validateEvent(
    event: SerializedDomainEvent
): string {
    if (
        typeof event !== "object" ||
        event === null
    ) {
        throw new ValidationError(
            "Event must be an object"
        );
    }

    assertNonEmptyString(event.eventId, "eventId");
    assertNonEmptyString(event.eventType, "eventType");
    assertNonEmptyString(event.aggregateId, "aggregateId");
    assertNonEmptyString(event.occurredAt, "occurredAt");

    parseCanonicalDate(
        event.occurredAt,
        "event occurredAt"
    );

    if (
        !Number.isInteger(event.version) ||
        event.version <= 0
    ) {
        throw new ValidationError(
            "Event version must be a positive integer"
        );
    }

    return serializePayload(event.payload);
}

export class SqliteOutboxRepository
    implements OutboxRepository {

    constructor(
        private readonly database: Database
    ) { }

    async enqueue(
        event: SerializedDomainEvent
    ): Promise<void> {
        const payload = validateEvent(event);

        this.database.run(
            `INSERT INTO outbox (
                event_id,
                event_type,
                aggregate_id,
                occurred_at,
                version,
                payload,
                next_attempt_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                event.eventId,
                event.eventType,
                event.aggregateId,
                event.occurredAt,
                event.version,
                payload,
                event.occurredAt
            ]
        );
    }

    async findPending(
        now: Date,
        limit: number
    ): Promise<OutboxMessage[]> {
        assertValidDate(now, "now");

        if (
            !Number.isInteger(limit) ||
            limit <= 0
        ) {
            throw new ValidationError(
                "Limit must be a positive integer"
            );
        }

        const statement = this.database.prepare(
            `SELECT
                event_id,
                event_type,
                aggregate_id,
                occurred_at,
                version,
                payload,
                attempts,
                next_attempt_at,
                last_error,
                processed_at
            FROM outbox
            WHERE processed_at IS NULL
              AND next_attempt_at <= ?
            ORDER BY sequence ASC
            LIMIT ?`
        );

        const messages: OutboxMessage[] = [];

        try {
            statement.bind([
                now.toISOString(),
                limit
            ]);

            while (statement.step()) {
                const row = statement.getAsObject() as unknown as OutboxRow;

                messages.push(
                    this.deserializeRow(row)
                );
            }

            return messages;
        } finally {
            statement.free();
        }
    }

    async markAsProcessed(
        eventId: string,
        processedAt: Date
    ): Promise<void> {
        assertNonEmptyString(eventId, "eventId");
        assertValidDate(processedAt, "processedAt");

        this.database.run(
            `UPDATE outbox
             SET processed_at = ?
             WHERE event_id = ?
               AND processed_at IS NULL`,
            [
                processedAt.toISOString(),
                eventId
            ]
        );

        if (this.database.getRowsModified() === 0) {
            this.assertPendingEventExists(eventId);
        }
    }

    async recordFailure(
        input: RecordOutboxFailureInput
    ): Promise<void> {
        if (
            typeof input !== "object" ||
            input === null
        ) {
            throw new ValidationError(
                "Failure input must be an object"
            );
        }

        assertNonEmptyString(input.eventId, "eventId");
        assertNonEmptyString(input.error, "error");
        assertValidDate(
            input.nextAttemptAt,
            "nextAttemptAt"
        );

        this.database.run(
            `UPDATE outbox
             SET
                attempts = attempts + 1,
                last_error = ?,
                next_attempt_at = ?
             WHERE event_id = ?
               AND processed_at IS NULL`,
            [
                input.error,
                input.nextAttemptAt.toISOString(),
                input.eventId
            ]
        );

        if (this.database.getRowsModified() === 0) {
            this.assertPendingEventExists(input.eventId);
        }
    }

    private assertPendingEventExists(
        eventId: string
    ): void {
        const statement = this.database.prepare(
            `SELECT processed_at
             FROM outbox
             WHERE event_id = ?`
        );

        try {
            statement.bind([eventId]);

            if (!statement.step()) {
                throw new NotFoundError(
                    "Outbox event",
                    eventId
                );
            }

            throw new Error(
                `Outbox event "${eventId}" has already been processed`
            );
        } finally {
            statement.free();
        }
    }

    private deserializeRow(
        row: OutboxRow
    ): OutboxMessage {
        return {
            event: {
                eventId: row.event_id,
                eventType: row.event_type,
                aggregateId: row.aggregate_id,
                occurredAt: parseCanonicalDate(
                    row.occurred_at,
                    "event occurredAt"
                ).toISOString(),
                version: row.version,
                payload: deserializePayload(row.payload)
            },
            attempts: row.attempts,
            nextAttemptAt: parseCanonicalDate(
                row.next_attempt_at,
                "nextAttemptAt"
            ),
            lastError: row.last_error,
            processedAt: row.processed_at === null
                ? null
                : parseCanonicalDate(
                    row.processed_at,
                    "processedAt"
                )
        };
    }
}

export function createSqliteOutboxRepository(
    database: Database
): SqliteOutboxRepository {
    return new SqliteOutboxRepository(database);
}
