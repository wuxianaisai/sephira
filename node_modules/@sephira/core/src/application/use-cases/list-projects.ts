import { Project } from "../../domain/entities/project.js";
import type { Repository } from "../ports/repository.js";

export class ListProjects {
    constructor(
        private readonly projectRepository: Repository<Project>
    ) { }

    async execute(): Promise<readonly Project[]> {
        return this.projectRepository.findAll();
    }
}