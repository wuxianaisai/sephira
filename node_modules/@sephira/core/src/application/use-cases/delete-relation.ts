import type { EntityId } from "../../shared/identity.js";
import { NotFoundError } from "../../shared/errors.js";
import type { RelationRepository } from "../ports/relation-repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";

export interface DeleteRelationInput {
    id: EntityId;
}

export class DeleteRelation {
    constructor(
        private readonly relationRepository: RelationRepository,
        private readonly unitOfWork: UnitOfWork
    ) { }

    async execute(input: DeleteRelationInput): Promise<void> {
        await this.unitOfWork.execute(async () => {
            const relation = await this.relationRepository.findById(input.id);

            if (!relation) {
                throw new NotFoundError("Relation not found", input.id);
            }

            await this.relationRepository.delete(input.id);
        });
    }
}