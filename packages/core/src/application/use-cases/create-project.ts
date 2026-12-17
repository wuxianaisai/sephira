import type { Clock } from "../../shared/clock.js";
import type { IdGenerator } from "../../shared/identity.js";

import { Project } from "../../domain/entities/project.js";
import { ProjectCreatedEvent } from "../../domain/events/project-created.event.js";
import { serializeDomainEvent } from "../../domain/events/domain-event-serializer.js";

import type { Repository } from "../ports/repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";
import type { OutboxRepository } from "../ports/outbox-repository.js";

import {
    assertNonEmptyString,
    assertOptionalString
} from "../../shared/validation.js";

export interface CreateProjectInput {
    title: string;
    description?: string;
}

export class CreateProject {
    constructor(
        private readonly projectRepository: Repository<Project>,
        private readonly unitOfWork: UnitOfWork,
        private readonly idGenerator: IdGenerator,
        private readonly clock: Clock,
        private readonly outboxRepository?: OutboxRepository
    ) {}

    async execute(input: CreateProjectInput): Promise<Project> {
        assertNonEmptyString(input.title, "Project title");
        assertOptionalString(input.description, "Project description");

        const now = this.clock.now();

        const project = new Project({
            id: this.idGenerator.generate(),
            title: input.title,
            description: input.description,
            createdAt: now,
            updatedAt: now
        });

        await this.unitOfWork.execute(async () => {
            await this.projectRepository.save(project);

            if (this.outboxRepository) {
                const event = new ProjectCreatedEvent({
                    eventId: this.idGenerator.generate(),
                    aggregateId: project.id,
                    occurredAt: now,
                    title: project.title
                });

                await this.outboxRepository.enqueue(
                    serializeDomainEvent(event)
                );
            }
        });

        return project;
    }
}
