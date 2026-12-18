import type { Clock } from "../../shared/clock.js";
import type { EntityId, IdGenerator } from "../../shared/identity.js";

import { Relation } from "../../domain/entities/relation.js";
import { RelationCreatedEvent } from "../../domain/events/relation-created.event.js";
import { serializeDomainEvent } from "../../domain/events/domain-event-serializer.js";

import type { RelationRepository } from "../ports/relation-repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";
import type { OutboxRepository } from "../ports/outbox-repository.js";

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
        private readonly clock: Clock,
        private readonly outboxRepository?: OutboxRepository
    ) {}

    async execute(input: CreateRelationInput): Promise<Relation> {
        assertNonEmptyString(input.sourceId, "Source ID");
        assertNonEmptyString(input.targetId, "Target ID");
        assertNonEmptyString(input.type, "Relation type");

        const now = this.clock.now();

        const relation = new Relation({
            id: this.idGenerator.generate(),
            sourceId: input.sourceId,
            targetId: input.targetId,
            type: input.type,
            createdAt: now
        });

        await this.unitOfWork.execute(async () => {
            await this.relationRepository.save(relation);

            if (this.outboxRepository) {
                const event = new RelationCreatedEvent({
                    eventId: this.idGenerator.generate(),
                    aggregateId: relation.id,
                    occurredAt: now,
                    sourceId: relation.sourceId,
                    targetId: relation.targetId,
                    type: relation.type
                });

                await this.outboxRepository.enqueue(
                    serializeDomainEvent(event)
                );
            }
        });

        return relation;
    }
}
