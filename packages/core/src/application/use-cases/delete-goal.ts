import type { Clock } from "../../shared/clock.js";
import type {
    EntityId,
    IdGenerator
} from "../../shared/identity.js";

import { NotFoundError } from "../../shared/errors.js";

import { Goal } from "../../domain/entities/goal.js";
import { GoalDeletedEvent } from "../../domain/events/goal-deleted.event.js";
import { serializeDomainEvent } from "../../domain/events/domain-event-serializer.js";

import type { Repository } from "../ports/repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";
import type { OutboxRepository } from "../ports/outbox-repository.js";

export interface DeleteGoalInput {
    id: EntityId;
}

export class DeleteGoal {
    constructor(
        private readonly goalRepository: Repository<Goal>,
        private readonly unitOfWork: UnitOfWork,
        private readonly clock: Clock,
        private readonly idGenerator?: IdGenerator,
        private readonly outboxRepository?: OutboxRepository
    ) {}

    async execute(input: DeleteGoalInput): Promise<void> {
        if (this.outboxRepository && !this.idGenerator) {
            throw new Error(
                "IdGenerator is required when OutboxRepository is configured"
            );
        }

        await this.unitOfWork.execute(async () => {
            const goal = await this.goalRepository.findById(input.id);

            if (!goal) {
                throw new NotFoundError("Goal not found", input.id);
            }

            await this.goalRepository.delete(input.id);

            if (this.outboxRepository) {
                const event = new GoalDeletedEvent({
                    eventId: this.idGenerator!.generate(),
                    aggregateId: goal.id,
                    occurredAt: this.clock.now(),
                    title: goal.title
                });

                await this.outboxRepository.enqueue(
                    serializeDomainEvent(event)
                );
            }
        });
    }
}