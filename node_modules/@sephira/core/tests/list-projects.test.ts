import { describe, it, expect, vi } from "vitest";
import {
    ListProjects,
    Project
} from "../src/index.js";
import type { Repository, EntityId } from "../src/index.js";

describe("ListProjects", () => {
    function createTestEnvironment() {
        const projects = [
            new Project({
                id: "project-1" as EntityId,
                title: "First project",
                createdAt: new Date(),
                updatedAt: new Date()
            }),
            new Project({
                id: "project-2" as EntityId,
                title: "Second project",
                createdAt: new Date(),
                updatedAt: new Date()
            })
        ];

        const repository: Repository<Project> = {
            findById: vi.fn(async (id) =>
                projects.find((project) => project.id === id) ?? null
            ),
            findAll: vi.fn(async () => projects),
            save: vi.fn(async () => { }),
            delete: vi.fn(async () => { }),
            exists: vi.fn(async () => false)
        };

        return {
            useCase: new ListProjects(repository),
            repository,
            projects
        };
    }

    it("returns all projects", async () => {
        const { useCase, projects } = createTestEnvironment();

        const result = await useCase.execute();

        expect(result).toEqual(projects);
        expect(result).toHaveLength(2);
    });

    it("returns an empty array when there are no projects", async () => {
        const repository: Repository<Project> = {
            findById: vi.fn(async () => null),
            findAll: vi.fn(async () => []),
            save: vi.fn(async () => { }),
            delete: vi.fn(async () => { }),
            exists: vi.fn(async () => false)
        };

        const useCase = new ListProjects(repository);

        expect(await useCase.execute()).toEqual([]);
    });

    it("calls repository.findAll", async () => {
        const { useCase, repository } = createTestEnvironment();

        await useCase.execute();

        expect(repository.findAll).toHaveBeenCalledOnce();
    });
});