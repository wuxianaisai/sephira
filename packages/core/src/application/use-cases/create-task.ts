import type { Clock } from "../../shared/clock.js";
import type { IdGenerator } from "../../shared/identity.js";

import { Task } from "../../domain/entities/task.js";
import { TaskCreatedEvent } from "../../domain/events/task-created.event.js";

import type { Repository } from "../ports/repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";
import type { EventBus } from "../ports/event-bus.js";

import {
    assertNonEmptyString,
    assertOptionalString
} from "../../shared/validation.js";

export interface CreateTaskInput {
    title: string;
    description?: string;
}

export class CreateTask {
    constructor(
        private readonly taskRepository: Repository<Task>,
        private readonly unitOfWork: UnitOfWork,
        private readonly idGenerator: IdGenerator,
        private readonly clock: Clock,
        private readonly eventBus?: EventBus
    ) { }

    async execute(input: CreateTaskInput): Promise<Task> {
        assertNonEmptyString(input.title, "Task title");
        assertOptionalString(input.description, "Task description");

        const now = this.clock.now();

        const task = new Task({
            id: this.idGenerator.generate(),
            title: input.title,
            description: input.description,
            createdAt: now,
            updatedAt: now
        });

        await this.unitOfWork.execute(async () => {
            await this.taskRepository.save(task);
        });

        if (this.eventBus) {
            const event = new TaskCreatedEvent({
                eventId: this.idGenerator.generate(),
                aggregateId: task.id,
                occurredAt: now,
                title: task.title
            });

            await this.eventBus.publish(event);
        }

        return task;
    }
}
