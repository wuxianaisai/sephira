import type {
    Clock,
    EventBus,
    OutboxRepository
} from "@sephira/core";

import {
    deserializeDomainEvent
} from "@sephira/core";

export interface OutboxDispatcherOptions {
    readonly batchSize?: number;
    readonly baseRetryDelayMs?: number;
    readonly maxRetryDelayMs?: number;
}

export interface OutboxDispatchResult {
    readonly processed: number;
    readonly failed: number;
}

const DEFAULT_BATCH_SIZE = 50;
const DEFAULT_BASE_RETRY_DELAY_MS = 1_000;
const DEFAULT_MAX_RETRY_DELAY_MS = 60_000;
const MAX_ERROR_LENGTH = 2_000;

export class OutboxDispatcher {
    private readonly batchSize: number;
    private readonly baseRetryDelayMs: number;
    private readonly maxRetryDelayMs: number;

    constructor(
        private readonly outboxRepository: OutboxRepository,
        private readonly eventBus: EventBus,
        private readonly clock: Clock,
        options: OutboxDispatcherOptions = {}
    ) {
        this.batchSize =
            options.batchSize ?? DEFAULT_BATCH_SIZE;

        this.baseRetryDelayMs =
            options.baseRetryDelayMs ?? DEFAULT_BASE_RETRY_DELAY_MS;

        this.maxRetryDelayMs =
            options.maxRetryDelayMs ?? DEFAULT_MAX_RETRY_DELAY_MS;

        this.validateOptions();
    }

    async dispatchPending(): Promise<OutboxDispatchResult> {
        const messages = await this.outboxRepository.findPending(
            this.clock.now(),
            this.batchSize
        );

        let processed = 0;
        let failed = 0;

        for (const message of messages) {
            try {
                const event = deserializeDomainEvent(message.event);

                await this.eventBus.publish(event);

                await this.outboxRepository.markAsProcessed(
                    message.event.eventId,
                    this.clock.now()
                );

                processed++;
            } catch (error) {
                const nextAttemptAt = new Date(
                    this.clock.now().getTime() +
                    this.calculateRetryDelay(message.attempts)
                );

                await this.outboxRepository.recordFailure({
                    eventId: message.event.eventId,
                    error: this.getErrorMessage(error),
                    nextAttemptAt
                });

                failed++;
            }
        }

        return {
            processed,
            failed
        };
    }

    private calculateRetryDelay(attempts: number): number {
        const exponent = Math.min(attempts, 30);

        const delay =
            this.baseRetryDelayMs * Math.pow(2, exponent);

        return Math.min(
            delay,
            this.maxRetryDelayMs
        );
    }

    private getErrorMessage(error: unknown): string {
        const message =
            error instanceof Error
                ? error.message
                : String(error);

        return message.slice(0, MAX_ERROR_LENGTH);
    }

    private validateOptions(): void {
        if (
            !Number.isInteger(this.batchSize) ||
            this.batchSize <= 0
        ) {
            throw new Error(
                "Outbox dispatcher batchSize must be a positive integer"
            );
        }

        if (
            !Number.isFinite(this.baseRetryDelayMs) ||
            this.baseRetryDelayMs <= 0
        ) {
            throw new Error(
                "Outbox dispatcher baseRetryDelayMs must be positive"
            );
        }

        if (
            !Number.isFinite(this.maxRetryDelayMs) ||
            this.maxRetryDelayMs < this.baseRetryDelayMs
        ) {
            throw new Error(
                "Outbox dispatcher maxRetryDelayMs must be greater than or equal to baseRetryDelayMs"
            );
        }
    }
}