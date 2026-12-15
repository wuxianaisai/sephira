import type { Clock } from "../../shared/clock.js";
import type { IdGenerator } from "../../shared/identity.js";
import { Project } from "../../domain/entities/project.js";
import type { Repository } from "../ports/repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";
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
        private readonly clock: Clock
    ) { }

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
        });

        return project;
    }
}