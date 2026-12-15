import type { EntityId } from "../../shared/identity.js";

import { NotFoundError } from "../../shared/errors.js";
import type { Repository } from "../ports/repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";
import type { Task } from "../../domain/entities/task.js";

export interface DeleteTaskInput {
    id: EntityId;
}

export class DeleteTask {
    constructor(
        private readonly taskRepository: Repository<Task>,
        private readonly unitOfWork: UnitOfWork
    ) { }

    async execute(input: DeleteTaskInput): Promise<void> {
        await this.unitOfWork.execute(async () => {
            const task = await this.taskRepository.findById(input.id);

            if (!task) {
                throw new NotFoundError("Task not found", input.id);
            }

            await this.taskRepository.delete(input.id);
        });
    }
}
