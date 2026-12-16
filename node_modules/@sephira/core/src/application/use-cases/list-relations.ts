import type { EntityId } from "../../shared/identity.js";
import type { Relation } from "../../domain/entities/relation.js";
import type { RelationRepository } from "../ports/relation-repository.js";

export interface ListRelationsInput {
    sourceId?: EntityId;
    targetId?: EntityId;
    entityId?: EntityId;
    type?: string;
}

export class ListRelations {
    constructor(
        private readonly relationRepository: RelationRepository
    ) { }

    async execute(
        input: ListRelationsInput = {}
    ): Promise<readonly Relation[]> {
        if (input.entityId !== undefined) {
            return this.relationRepository.findByEntityId(input.entityId);
        }

        if (input.sourceId !== undefined) {
            return this.relationRepository.findBySourceId(input.sourceId);
        }

        if (input.targetId !== undefined) {
            return this.relationRepository.findByTargetId(input.targetId);
        }

        if (input.type !== undefined) {
            return this.relationRepository.findByType(input.type);
        }

        return this.relationRepository.findAll();
    }
}