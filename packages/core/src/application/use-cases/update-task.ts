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
import type {
    TaskPriority,
    TaskStatus
} from "../../domain/entities/task.js";

import { TaskUpdatedEvent } from "../../domain/events/task-updated.event.js";
import { serializeDomainEvent } from "../../domain/events/domain-event-serializer.js";

import type { Repository } from "../ports/repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";
import type { OutboxRepository } from "../ports/outbox-repository.js";

import {
    assertNonEmptyString,
    assertOptionalString
} from "../../shared/validation.js";

export interface UpdateTaskInput {
    id: EntityId;
    title?: string;
    description?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    dueDate?: string | null;
    estimatedDurationSeconds?: number | null;
}

export class UpdateTask {
    constructor(
        private readonly taskRepository: Repository<Task>,
        private readonly unitOfWork: UnitOfWork,
        private readonly clock: Clock,
        private readonly idGenerator?: IdGenerator,
        private readonly outboxRepository?: OutboxRepository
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
            input.priority !== undefined &&
            !["low", "medium", "high", "urgent"].includes(input.priority)
        ) {
            throw new ValidationError("Invalid task priority");
        }

        if (
            input.dueDate !== undefined &&
            input.dueDate !== null
        ) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dueDate)) {
                throw new ValidationError(
                    "Task due date must use YYYY-MM-DD format"
                );
            }

            const date = new Date(`${input.dueDate}T00:00:00.000Z`);

            if (
                Number.isNaN(date.getTime()) ||
                date.toISOString().slice(0, 10) !== input.dueDate
            ) {
                throw new ValidationError("Task due date is invalid");
            }
        }

        if (
            input.estimatedDurationSeconds !== undefined &&
            input.estimatedDurationSeconds !== null &&
            (
                !Number.isSafeInteger(input.estimatedDurationSeconds) ||
                input.estimatedDurationSeconds <= 0
            )
        ) {
            throw new ValidationError(
                "Task estimated duration must be a positive safe integer"
            );
        }

        if (
            input.title === undefined &&
            input.description === undefined &&
            input.status === undefined &&
            input.priority === undefined &&
            input.dueDate === undefined &&
            input.estimatedDurationSeconds === undefined
        ) {
            throw new ValidationError(
                "At least one field must be provided"
            );
        }

        if (this.outboxRepository && !this.idGenerator) {
            throw new Error(
                "IdGenerator is required when OutboxRepository is configured"
            );
        }

        const updatedTask = await this.unitOfWork.execute(async () => {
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

            if (input.priority !== undefined) {
                task = task.updatePriority(input.priority, now);
            }

            if (input.dueDate !== undefined) {
                task = task.updateDueDate(input.dueDate, now);
            }

            if (input.estimatedDurationSeconds !== undefined) {
                task = task.updateEstimatedDuration(
                    input.estimatedDurationSeconds,
                    now
                );
            }

            await this.taskRepository.save(task);

            if (this.outboxRepository) {
                const event = new TaskUpdatedEvent({
                    eventId: this.idGenerator!.generate(),
                    aggregateId: task.id,
                    occurredAt: task.updatedAt,
                    title: task.title,
                    description: task.description,
                    status: task.status,
                    priority: task.priority,
                    dueDate: task.dueDate,
                    estimatedDurationSeconds:
                        task.estimatedDurationSeconds
                });

                await this.outboxRepository.enqueue(
                    serializeDomainEvent(event)
                );
            }

            return task;
        });

        return updatedTask;
    }
}
