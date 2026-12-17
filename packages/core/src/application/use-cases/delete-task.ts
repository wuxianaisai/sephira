import type { Clock } from "../../shared/clock.js";
import type {
    EntityId,
    IdGenerator
} from "../../shared/identity.js";

import { NotFoundError } from "../../shared/errors.js";

import type { Task } from "../../domain/entities/task.js";
import { TaskDeletedEvent } from "../../domain/events/task-deleted.event.js";
import { serializeDomainEvent } from "../../domain/events/domain-event-serializer.js";

import type { Repository } from "../ports/repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";
import type { OutboxRepository } from "../ports/outbox-repository.js";

export interface DeleteTaskInput {
    id: EntityId;
}

export class DeleteTask {
    constructor(
        private readonly taskRepository: Repository<Task>,
        private readonly unitOfWork: UnitOfWork,
        private readonly clock: Clock,
        private readonly idGenerator?: IdGenerator,
        private readonly outboxRepository?: OutboxRepository
    ) { }

    async execute(input: DeleteTaskInput): Promise<void> {
        if (this.outboxRepository && !this.idGenerator) {
            throw new Error(
                "IdGenerator is required when OutboxRepository is configured"
            );
        }

        await this.unitOfWork.execute(async () => {
            const task = await this.taskRepository.findById(input.id);

            if (!task) {
                throw new NotFoundError("Task not found", input.id);
            }

            await this.taskRepository.delete(input.id);

            if (this.outboxRepository) {
                const event = new TaskDeletedEvent({
                    eventId: this.idGenerator!.generate(),
                    aggregateId: task.id,
                    occurredAt: this.clock.now(),
                    title: task.title
                });

                await this.outboxRepository.enqueue(
                    serializeDomainEvent(event)
                );
            }
        });
    }
}
