import type { EntityId } from "../../shared/identity.js";

import { NotFoundError } from "../../shared/errors.js";
import type { Repository } from "../ports/repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";
import type { EventBus } from "../ports/event-bus.js";
import type { IdGenerator } from "../../shared/identity.js";

import type { Task } from "../../domain/entities/task.js";
import { TaskDeletedEvent } from "../../domain/events/task-deleted.event.js";

export interface DeleteTaskInput {
    id: EntityId;
}

export class DeleteTask {
    constructor(
        private readonly taskRepository: Repository<Task>,
        private readonly unitOfWork: UnitOfWork,
        private readonly idGenerator?: IdGenerator,
        private readonly eventBus?: EventBus
    ) { }

    async execute(input: DeleteTaskInput): Promise<void> {
        let deletedTask: Task | undefined;

        await this.unitOfWork.execute(async () => {
            const task = await this.taskRepository.findById(input.id);

            if (!task) {
                throw new NotFoundError("Task not found", input.id);
            }

            deletedTask = task;

            await this.taskRepository.delete(input.id);
        });

        if (this.eventBus && deletedTask) {
            if (!this.idGenerator) {
                throw new Error(
                    "IdGenerator is required when EventBus is provided"
                );
            }

            await this.eventBus.publish(
                new TaskDeletedEvent({
                    eventId: this.idGenerator.generate(),
                    aggregateId: deletedTask.id,
                    occurredAt: new Date(),
                    title: deletedTask.title
                })
            );
        }
    }
}
