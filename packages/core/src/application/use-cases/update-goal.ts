import type { Clock } from "../../shared/clock.js";
import type {
    EntityId,
    IdGenerator
} from "../../shared/identity.js";

import {
    NotFoundError,
    ValidationError
} from "../../shared/errors.js";

import { Goal } from "../../domain/entities/goal.js";
import type { GoalStatus } from "../../domain/entities/goal.js";

import { GoalUpdatedEvent } from "../../domain/events/goal-updated.event.js";
import { serializeDomainEvent } from "../../domain/events/domain-event-serializer.js";

import type { Repository } from "../ports/repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";
import type { OutboxRepository } from "../ports/outbox-repository.js";

import {
    assertNonEmptyString,
    assertOptionalString
} from "../../shared/validation.js";

export interface UpdateGoalInput {
    id: EntityId;
    title?: string;
    description?: string;
    status?: GoalStatus;
    targetDate?: string | null;
}

export class UpdateGoal {
    constructor(
        private readonly goalRepository: Repository<Goal>,
        private readonly unitOfWork: UnitOfWork,
        private readonly clock: Clock,
        private readonly idGenerator: IdGenerator,
        private readonly outboxRepository?: OutboxRepository
    ) { }

    async execute(input: UpdateGoalInput): Promise<Goal> {
        if (
            input.title === undefined &&
            input.description === undefined &&
            input.status === undefined &&
            input.targetDate === undefined
        ) {
            throw new ValidationError(
                "At least one field must be provided"
            );
        }

        if (input.title !== undefined) {
            assertNonEmptyString(input.title, "Goal title");
        }

        if (input.description !== undefined) {
            assertOptionalString(
                input.description,
                "Goal description"
            );
        }

        if (
            input.status !== undefined &&
            !["active", "on_hold", "completed", "archived"].includes(
                input.status
            )
        ) {
            throw new ValidationError("Invalid goal status");
        }

        if (this.outboxRepository && !this.idGenerator) {
            throw new Error(
                "IdGenerator is required when OutboxRepository is configured"
            );
        }

        return this.unitOfWork.execute(async () => {
            const existing = await this.goalRepository.findById(input.id);

            if (!existing) {
                throw new NotFoundError("Goal not found", input.id);
            }

            const now = this.clock.now();
            let updated = existing;

            if (input.title !== undefined) {
                updated = updated.rename(input.title, now);
            }

            if (input.description !== undefined) {
                updated = updated.updateDescription(
                    input.description,
                    now
                );
            }

            if (input.status !== undefined) {
                updated = updated.changeStatus(input.status, now);
            }

            if (input.targetDate !== undefined) {
                updated = updated.updateTargetDate(
                    input.targetDate,
                    now
                );
            }

            await this.goalRepository.save(updated);

            if (this.outboxRepository) {
                const event = new GoalUpdatedEvent({
                    eventId: this.idGenerator.generate(),
                    aggregateId: updated.id,
                    occurredAt: updated.updatedAt,
                    title: updated.title,
                    description: updated.description,
                    status: updated.status,
                    targetDate: updated.targetDate
                });

                await this.outboxRepository.enqueue(
                    serializeDomainEvent(event)
                );
            }

            return updated;
        });
    }
}