import type { Clock } from "../../shared/clock.js";
import type { EntityId, IdGenerator } from "../../shared/identity.js";
import { Relation } from "../../domain/entities/relation.js";
import type { RelationRepository } from "../ports/relation-repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";
import { assertNonEmptyString } from "../../shared/validation.js";

export interface CreateRelationInput {
    sourceId: EntityId;
    targetId: EntityId;
    type: string;
}

export class CreateRelation {
    constructor(
        private readonly relationRepository: RelationRepository,
        private readonly unitOfWork: UnitOfWork,
        private readonly idGenerator: IdGenerator,
        private readonly clock: Clock
    ) { }

    async execute(input: CreateRelationInput): Promise<Relation> {
        assertNonEmptyString(input.sourceId, "Source ID");
        assertNonEmptyString(input.targetId, "Target ID");
        assertNonEmptyString(input.type, "Relation type");

        const relation = new Relation({
            id: this.idGenerator.generate(),
            sourceId: input.sourceId,
            targetId: input.targetId,
            type: input.type,
            createdAt: this.clock.now()
        });

        await this.unitOfWork.execute(async () => {
            await this.relationRepository.save(relation);
        });

        return relation;
    }
}