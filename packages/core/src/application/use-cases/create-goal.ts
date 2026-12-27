import type { Clock } from "../../shared/clock.js";
import type { IdGenerator } from "../../shared/identity.js";

import { Goal } from "../../domain/entities/goal.js";
import { GoalCreatedEvent } from "../../domain/events/goal-created.event.js";
import { serializeDomainEvent } from "../../domain/events/domain-event-serializer.js";

import type { Repository } from "../ports/repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";
import type { OutboxRepository } from "../ports/outbox-repository.js";

import {
    assertNonEmptyString,
    assertOptionalString
} from "../../shared/validation.js";

export interface CreateGoalInput {
    title: string;
    description?: string;
    targetDate?: string | null;
}

export class CreateGoal {
    constructor(
        private readonly goalRepository: Repository<Goal>,
        private readonly unitOfWork: UnitOfWork,
        private readonly idGenerator: IdGenerator,
        private readonly clock: Clock,
        private readonly outboxRepository?: OutboxRepository
    ) { }

    async execute(input: CreateGoalInput): Promise<Goal> {
        assertNonEmptyString(input.title, "Goal title");
        assertOptionalString(input.description, "Goal description");

        const now = this.clock.now();

        const goal = new Goal({
            id: this.idGenerator.generate(),
            title: input.title,
            description: input.description,
            targetDate: input.targetDate,
            createdAt: now,
            updatedAt: now
        });

        await this.unitOfWork.execute(async () => {
            await this.goalRepository.save(goal);

            if (this.outboxRepository) {
                const event = new GoalCreatedEvent({
                    eventId: this.idGenerator.generate(),
                    aggregateId: goal.id,
                    occurredAt: now,
                    title: goal.title,
                    description: goal.description,
                    status: goal.status,
                    targetDate: goal.targetDate
                });

                await this.outboxRepository.enqueue(
                    serializeDomainEvent(event)
                );
            }
        });

        return goal;
    }
}