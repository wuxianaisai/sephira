import type { Clock } from "../../shared/clock.js";
import type {
    EntityId,
    IdGenerator
} from "../../shared/identity.js";

import {
    NotFoundError,
    ValidationError
} from "../../shared/errors.js";

import { Task } from "../../domain/entities/task.js";
import type { TaskStatus } from "../../domain/entities/task.js";
import { TaskUpdatedEvent } from "../../domain/events/task-updated.event.js";

import type { Repository } from "../ports/repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";
import type { EventBus } from "../ports/event-bus.js";

import {
    assertNonEmptyString,
    assertOptionalString
} from "../../shared/validation.js";

export interface UpdateTaskInput {
    id: EntityId;
    title?: string;
    description?: string;
    status?: TaskStatus;
}

export class UpdateTask {
    constructor(
        private readonly taskRepository: Repository<Task>,
        private readonly unitOfWork: UnitOfWork,
        private readonly clock: Clock,
        private readonly idGenerator?: IdGenerator,
        private readonly eventBus?: EventBus
    ) { }

    async execute(input: UpdateTaskInput): Promise<Task> {
        if (input.title !== undefined) {
            assertNonEmptyString(input.title, "Task title");
        }

        if (input.description !== undefined) {
            assertOptionalString(input.description, "Task description");
        }

        if (
            input.status !== undefined &&
            !["todo", "in_progress", "completed"].includes(input.status)
        ) {
            throw new ValidationError("Invalid task status");
        }

        if (
            input.title === undefined &&
            input.description === undefined &&
            input.status === undefined
        ) {
            throw new ValidationError(
                "At least one field must be provided"
            );
        }

        // Check dependencies before starting the transaction.
        if (this.eventBus && !this.idGenerator) {
            throw new Error(
                "IdGenerator is required when EventBus is configured"
            );
        }

        let updatedTask!: Task;

        await this.unitOfWork.execute(async () => {
            const existingTask = await this.taskRepository.findById(
                input.id
            );

            if (!existingTask) {
                throw new NotFoundError("Task not found", input.id);
            }

            const now = this.clock.now();
            let task = existingTask;

            if (input.title !== undefined) {
                task = task.rename(input.title, now);
            }

            if (input.description !== undefined) {
                task = task.updateDescription(input.description, now);
            }

            if (input.status !== undefined) {
                task = task.changeStatus(input.status, now);
            }

            await this.taskRepository.save(task);

            updatedTask = task;
        });

        if (this.eventBus) {
            const event = new TaskUpdatedEvent({
                eventId: this.idGenerator!.generate(),
                aggregateId: updatedTask.id,
                occurredAt: updatedTask.updatedAt,
                title: updatedTask.title,
                description: updatedTask.description,
                status: updatedTask.status
            });

            await this.eventBus.publish(event);
        }

        return updatedTask;
    }
}
