import type { EntityId } from "../../shared/identity.js";
import { NotFoundError } from "../../shared/errors.js";
import { Project } from "../../domain/entities/project.js";
import type { Repository } from "../ports/repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";

export interface DeleteProjectInput {
    id: EntityId;
}

export class DeleteProject {
    constructor(
        private readonly projectRepository: Repository<Project>,
        private readonly unitOfWork: UnitOfWork
    ) { }

    async execute(input: DeleteProjectInput): Promise<void> {
        await this.unitOfWork.execute(async () => {
            const project = await this.projectRepository.findById(input.id);

            if (!project) {
                throw new NotFoundError("Project not found", input.id);
            }

            await this.projectRepository.delete(input.id);
        });
    }
}