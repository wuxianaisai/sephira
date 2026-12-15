import type { Clock } from "../../shared/clock.js";
import type { IdGenerator } from "../../shared/identity.js";

import { Task } from "../../domain/entities/task.js";

import type { Repository } from "../ports/repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";

export interface CreateTaskInput {
    title: string;
    description?: string;
}

export class CreateTask {
    constructor(
        private readonly taskRepository: Repository<Task>,
        private readonly unitOfWork: UnitOfWork,
        private readonly idGenerator: IdGenerator,
        private readonly clock: Clock
    ) { }

    async execute(input: CreateTaskInput): Promise<Task> {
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

        return task;
    }
}
