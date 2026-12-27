import type { EntityId } from "../../shared/identity.js";
import { NotFoundError } from "../../shared/errors.js";

import { Goal } from "../../domain/entities/goal.js";
import type { Repository } from "../ports/repository.js";

export interface GetGoalInput {
    id: EntityId;
}

export class GetGoal {
    constructor(
        private readonly goalRepository: Repository<Goal>
    ) { }

    async execute(input: GetGoalInput): Promise<Goal> {
        const goal = await this.goalRepository.findById(input.id);

        if (!goal) {
            throw new NotFoundError("Goal not found", input.id);
        }

        return goal;
    }
}