import { Task } from "../../domain/entities/task.js";
import type { Repository } from "../ports/repository.js";

export class ListTasks {
    constructor(private readonly taskRepository: Repository<Task>) { }

    async execute(): Promise<readonly Task[]> {
        return this.taskRepository.findAll();
    }
}