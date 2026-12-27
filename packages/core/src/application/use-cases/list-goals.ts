import { Goal } from "../../domain/entities/goal.js";
import type { Repository } from "../ports/repository.js";

export class ListGoals {
    constructor(
        private readonly goalRepository: Repository<Goal>
    ) {}

    async execute(): Promise<readonly Goal[]> {
        return this.goalRepository.findAll();
    }
}