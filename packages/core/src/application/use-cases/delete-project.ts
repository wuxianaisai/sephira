import type { Clock } from "../../shared/clock.js";
import type {
    EntityId,
    IdGenerator
} from "../../shared/identity.js";

import { NotFoundError } from "../../shared/errors.js";
import { Project } from "../../domain/entities/project.js";
import { ProjectDeletedEvent } from "../../domain/events/project-deleted.event.js";
import { serializeDomainEvent } from "../../domain/events/domain-event-serializer.js";

import type { Repository } from "../ports/repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";
import type { OutboxRepository } from "../ports/outbox-repository.js";

export interface DeleteProjectInput {
    id: EntityId;
}

export class DeleteProject {
    constructor(
        private readonly projectRepository: Repository<Project>,
        private readonly unitOfWork: UnitOfWork,
        private readonly clock: Clock,
        private readonly idGenerator?: IdGenerator,
        private readonly outboxRepository?: OutboxRepository
    ) {}

    async execute(input: DeleteProjectInput): Promise<void> {
        if (this.outboxRepository && !this.idGenerator) {
            throw new Error(
                "IdGenerator is required when OutboxRepository is configured"
            );
        }

        await this.unitOfWork.execute(async () => {
            const project = await this.projectRepository.findById(input.id);

            if (!project) {
                throw new NotFoundError("Project not found", input.id);
            }

            await this.projectRepository.delete(input.id);

            if (this.outboxRepository) {
                const event = new ProjectDeletedEvent({
                    eventId: this.idGenerator!.generate(),
                    aggregateId: project.id,
                    occurredAt: this.clock.now(),
                    title: project.title
                });

                await this.outboxRepository.enqueue(
                    serializeDomainEvent(event)
                );
            }
        });
    }
}
