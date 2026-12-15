import type { Clock } from "../../shared/clock.js";
import type { EntityId } from "../../shared/identity.js";

import { NotFoundError } from "../../shared/errors.js";
import { Task } from "../../domain/entities/task.js";
import type { TaskStatus } from "../../domain/entities/task.js";

import type { Repository } from "../ports/repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";

import {
    assertNonEmptyString,
    assertOptionalString
} from "../../shared/validation.js";

import { ValidationError } from "../../shared/errors.js";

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
        private readonly clock: Clock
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
            throw new Error("At least one field must be provided");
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

        return updatedTask;
    }
}
