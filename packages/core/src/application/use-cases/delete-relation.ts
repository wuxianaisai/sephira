import type { Clock } from "../../shared/clock.js";
import type {
    EntityId,
    IdGenerator
} from "../../shared/identity.js";

import { NotFoundError } from "../../shared/errors.js";

import type { Relation } from "../../domain/entities/relation.js";
import { RelationDeletedEvent } from "../../domain/events/relation-deleted.event.js";
import { serializeDomainEvent } from "../../domain/events/domain-event-serializer.js";

import type { RelationRepository } from "../ports/relation-repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";
import type { OutboxRepository } from "../ports/outbox-repository.js";

export interface DeleteRelationInput {
    id: EntityId;
}

export class DeleteRelation {
    constructor(
        private readonly relationRepository: RelationRepository,
        private readonly unitOfWork: UnitOfWork,
        private readonly clock: Clock,
        private readonly idGenerator?: IdGenerator,
        private readonly outboxRepository?: OutboxRepository
    ) {}

    async execute(input: DeleteRelationInput): Promise<void> {
        if (this.outboxRepository && !this.idGenerator) {
            throw new Error(
                "IdGenerator is required when OutboxRepository is provided"
            );
        }

        await this.unitOfWork.execute(async () => {
            const relation = await this.relationRepository.findById(input.id);

            if (!relation) {
                throw new NotFoundError("Relation not found", input.id);
            }

            await this.relationRepository.delete(input.id);

            if (this.outboxRepository) {
                const event = new RelationDeletedEvent({
                    eventId: this.idGenerator!.generate(),
                    aggregateId: relation.id,
                    occurredAt: this.clock.now(),
                    sourceId: relation.sourceId,
                    targetId: relation.targetId,
                    type: relation.type
                });

                await this.outboxRepository.enqueue(
                    serializeDomainEvent(event)
                );
            }
        });
    }
}
