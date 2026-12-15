import type { EntityId } from "../../shared/identity.js";
import { NotFoundError } from "../../shared/errors.js";
import { Project } from "../../domain/entities/project.js";
import type { Repository } from "../ports/repository.js";

export interface GetProjectInput {
    id: EntityId;
}

export class GetProject {
    constructor(
        private readonly projectRepository: Repository<Project>
    ) { }

    async execute(input: GetProjectInput): Promise<Project> {
        const project = await this.projectRepository.findById(input.id);

        if (!project) {
            throw new NotFoundError("Project not found", input.id);
        }

        return project;
    }
}