import { describe, it, expect, vi } from "vitest";
import {
    GetProject,
    Project,
    NotFoundError
} from "../src/index.js";
import type { Repository, EntityId } from "../src/index.js";

describe("GetProject", () => {
    const projectId = "project-1" as EntityId;

    function createTestEnvironment() {
        const project = new Project({
            id: projectId,
            title: "Test project",
            createdAt: new Date(),
            updatedAt: new Date()
        });

        const repository: Repository<Project> = {
            findById: vi.fn(async (id) => id === projectId ? project : null),
            findAll: vi.fn(async () => [project]),
            save: vi.fn(async () => { }),
            delete: vi.fn(async () => { }),
            exists: vi.fn(async (id) => id === projectId)
        };

        return {
            useCase: new GetProject(repository),
            repository,
            project
        };
    }

    it("returns an existing project", async () => {
        const { useCase, project } = createTestEnvironment();

        const result = await useCase.execute({ id: projectId });

        expect(result).toBe(project);
    });

    it("searches by the provided ID", async () => {
        const { useCase, repository } = createTestEnvironment();

        await useCase.execute({ id: projectId });

        expect(repository.findById).toHaveBeenCalledWith(projectId);
    });

    it("throws when the project does not exist", async () => {
        const { useCase } = createTestEnvironment();

        await expect(
            useCase.execute({ id: "missing" as EntityId })
        ).rejects.toBeInstanceOf(NotFoundError);
    });
});