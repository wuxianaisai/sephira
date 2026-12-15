import type { EntityId } from "../../shared/identity.js";

import { NotFoundError } from "../../shared/errors.js";
import { Task } from "../../domain/entities/task.js";
import type { Repository } from "../ports/repository.js";

export interface GetTaskInput {
    id: EntityId;
}

export class GetTask {
    constructor(
        private readonly taskRepository: Repository<Task>
    ) { }

    async execute(input: GetTaskInput): Promise<Task> {
        const task = await this.taskRepository.findById(input.id);

        if (!task) {
            throw new NotFoundError("Task not found", input.id);
        }

        return task;
    }
}
