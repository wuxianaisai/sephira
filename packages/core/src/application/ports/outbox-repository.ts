import type { SerializedDomainEvent } from "../../domain/events/serialized-domain-event.js";

export interface OutboxMessage {
    readonly event: SerializedDomainEvent;
    readonly attempts: number;
    readonly nextAttemptAt: Date;
    readonly lastError: string | null;
    readonly processedAt: Date | null;
}

export interface RecordOutboxFailureInput {
    readonly eventId: string;
    readonly error: string;
    readonly nextAttemptAt: Date;
}

export interface OutboxRepository {
    enqueue(event: SerializedDomainEvent): Promise<void>;

    findPending(
        now: Date,
        limit: number
    ): Promise<OutboxMessage[]>;

    markAsProcessed(
        eventId: string,
        processedAt: Date
    ): Promise<void>;

    recordFailure(
        input: RecordOutboxFailureInput
    ): Promise<void>;
}
