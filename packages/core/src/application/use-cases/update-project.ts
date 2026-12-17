import type { Clock } from "../../shared/clock.js";
import type {
    EntityId,
    IdGenerator
} from "../../shared/identity.js";

import {
    NotFoundError,
    ValidationError
} from "../../shared/errors.js";

import { Project } from "../../domain/entities/project.js";
import type { ProjectStatus } from "../../domain/entities/project.js";
import { ProjectUpdatedEvent } from "../../domain/events/project-updated.event.js";
import { serializeDomainEvent } from "../../domain/events/domain-event-serializer.js";

import type { Repository } from "../ports/repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";
import type { OutboxRepository } from "../ports/outbox-repository.js";

import {
    assertNonEmptyString,
    assertOptionalString
} from "../../shared/validation.js";

export interface UpdateProjectInput {
    id: EntityId;
    title?: string;
    description?: string;
    status?: ProjectStatus;
}

export class UpdateProject {
    constructor(
        private readonly projectRepository: Repository<Project>,
        private readonly unitOfWork: UnitOfWork,
        private readonly clock: Clock,
        private readonly idGenerator: IdGenerator,
        private readonly outboxRepository?: OutboxRepository
    ) {}

    async execute(input: UpdateProjectInput): Promise<Project> {
        if (
            input.title === undefined &&
            input.description === undefined &&
            input.status === undefined
        ) {
            throw new ValidationError(
                "At least one field must be provided"
            );
        }

        if (input.title !== undefined) {
            assertNonEmptyString(input.title, "Project title");
        }

        if (input.description !== undefined) {
            assertOptionalString(input.description, "Project description");
        }

        if (
            input.status !== undefined &&
            !["active", "on_hold", "completed", "archived"].includes(input.status)
        ) {
            throw new ValidationError("Invalid project status");
        }

        return this.unitOfWork.execute(async () => {
            const existing = await this.projectRepository.findById(input.id);

            if (!existing) {
                throw new NotFoundError("Project not found", input.id);
            }

            let updated = existing;
            const now = this.clock.now();

            if (input.title !== undefined) {
                updated = updated.rename(input.title, now);
            }

            if (input.description !== undefined) {
                updated = updated.updateDescription(input.description, now);
            }

            if (input.status !== undefined) {
                updated = updated.changeStatus(input.status, now);
            }

            await this.projectRepository.save(updated);

            if (this.outboxRepository) {
                const event = new ProjectUpdatedEvent({
                    eventId: this.idGenerator.generate(),
                    aggregateId: updated.id,
                    occurredAt: updated.updatedAt,
                    title: updated.title,
                    description: updated.description,
                    status: updated.status
                });

                await this.outboxRepository.enqueue(
                    serializeDomainEvent(event)
                );
            }

            return updated;
        });
    }
}
