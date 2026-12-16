import type { EntityId } from "../../shared/identity.js";
import { NotFoundError } from "../../shared/errors.js";
import type { Relation } from "../../domain/entities/relation.js";
import type { RelationRepository } from "../ports/relation-repository.js";

export interface GetRelationInput {
    id: EntityId;
}

export class GetRelation {
    constructor(
        private readonly relationRepository: RelationRepository
    ) { }

    async execute(input: GetRelationInput): Promise<Relation> {
        const relation = await this.relationRepository.findById(input.id);

        if (!relation) {
            throw new NotFoundError("Relation not found", input.id);
        }

        return relation;
    }
}