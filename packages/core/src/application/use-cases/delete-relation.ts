import type { Clock } from "../../shared/clock.js";
import type {
    EntityId,
    IdGenerator
} from "../../shared/identity.js";

import { NotFoundError } from "../../shared/errors.js";

import type { Relation } from "../../domain/entities/relation.js";
import { RelationDeletedEvent } from "../../domain/events/relation-deleted.event.js";

import type { RelationRepository } from "../ports/relation-repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";
import type { EventBus } from "../ports/event-bus.js";

export interface DeleteRelationInput {
    id: EntityId;
}

export class DeleteRelation {
    constructor(
        private readonly relationRepository: RelationRepository,
        private readonly unitOfWork: UnitOfWork,
        private readonly clock: Clock,
        private readonly idGenerator?: IdGenerator,
        private readonly eventBus?: EventBus
    ) { }

    async execute(input: DeleteRelationInput): Promise<void> {
        if (this.eventBus && !this.idGenerator) {
            throw new Error(
                "IdGenerator is required when EventBus is provided"
            );
        }

        let deletedRelation: Relation | undefined;

        await this.unitOfWork.execute(async () => {
            const relation = await this.relationRepository.findById(input.id);

            if (!relation) {
                throw new NotFoundError("Relation not found", input.id);
            }

            deletedRelation = relation;

            await this.relationRepository.delete(input.id);
        });

        if (this.eventBus && deletedRelation) {
            await this.eventBus.publish(
                new RelationDeletedEvent({
                    eventId: this.idGenerator!.generate(),
                    aggregateId: deletedRelation.id,
                    occurredAt: this.clock.now(),
                    sourceId: deletedRelation.sourceId,
                    targetId: deletedRelation.targetId,
                    type: deletedRelation.type
                })
            );
        }
    }
}