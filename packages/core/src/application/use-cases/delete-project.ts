import type { Clock } from "../../shared/clock.js";
import type {
    EntityId,
    IdGenerator
} from "../../shared/identity.js";

import { NotFoundError } from "../../shared/errors.js";
import { Project } from "../../domain/entities/project.js";
import { ProjectDeletedEvent } from "../../domain/events/project-deleted.event.js";

import type { Repository } from "../ports/repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";
import type { EventBus } from "../ports/event-bus.js";

export interface DeleteProjectInput {
    id: EntityId;
}

export class DeleteProject {
    constructor(
        private readonly projectRepository: Repository<Project>,
        private readonly unitOfWork: UnitOfWork,
        private readonly clock: Clock,
        private readonly idGenerator?: IdGenerator,
        private readonly eventBus?: EventBus
    ) { }

    async execute(input: DeleteProjectInput): Promise<void> {
        if (this.eventBus && !this.idGenerator) {
            throw new Error(
                "IdGenerator is required when EventBus is provided"
            );
        }

        let deletedProject: Project | undefined;

        await this.unitOfWork.execute(async () => {
            const project = await this.projectRepository.findById(input.id);

            if (!project) {
                throw new NotFoundError("Project not found", input.id);
            }

            deletedProject = project;

            await this.projectRepository.delete(input.id);
        });

        if (this.eventBus && deletedProject) {
            await this.eventBus.publish(
                new ProjectDeletedEvent({
                    eventId: this.idGenerator!.generate(),
                    aggregateId: deletedProject.id,
                    occurredAt: this.clock.now(),
                    title: deletedProject.title
                })
            );
        }
    }
}
