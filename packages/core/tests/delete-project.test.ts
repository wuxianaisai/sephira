import { describe, it, expect, vi } from "vitest";
import {
    DeleteProject,
    FixedClock,
    Project,
    NotFoundError
} from "../src/index.js";
import type {
    Repository,
    UnitOfWork,
    EntityId
} from "../src/index.js";

describe("DeleteProject", () => {
    const projectId = "project-1" as EntityId;

    function createTestEnvironment() {
        const project = new Project({
            id: projectId,
            title: "Test project",
            createdAt: new Date(),
            updatedAt: new Date()
        });

        const projects = new Map<EntityId, Project>([
            [projectId, project]
        ]);

        const repository: Repository<Project> = {
            findById: vi.fn(async (id) => projects.get(id) ?? null),
            findAll: vi.fn(async () => [...projects.values()]),
            save: vi.fn(async (item) => {
                projects.set(item.id, item);
            }),
            delete: vi.fn(async (id) => {
                projects.delete(id);
            }),
            exists: vi.fn(async (id) => projects.has(id))
        };

        const unitOfWork: UnitOfWork = {
            execute: vi.fn(async (operation) => operation())
        };

        const useCase = new DeleteProject(repository, unitOfWork);

        return { useCase, repository, unitOfWork, projects };
    }

    it("deletes an existing project", async () => {
        const { useCase, projects } = createTestEnvironment();

        await useCase.execute({ id: projectId });

        expect(projects.has(projectId)).toBe(false);
    });

    it("checks that the project exists before deletion", async () => {
        const { useCase, repository } = createTestEnvironment();

        await useCase.execute({ id: projectId });

        expect(repository.findById).toHaveBeenCalledWith(projectId);
        expect(repository.delete).toHaveBeenCalledWith(projectId);
    });

    it("throws when the project does not exist", async () => {
        const { useCase, repository } = createTestEnvironment();

        await expect(
            useCase.execute({ id: "missing" as EntityId })
        ).rejects.toBeInstanceOf(NotFoundError);

        expect(repository.delete).not.toHaveBeenCalled();
    });

    it("executes inside UnitOfWork", async () => {
        const { useCase, unitOfWork } = createTestEnvironment();

        await useCase.execute({ id: projectId });

        expect(unitOfWork.execute).toHaveBeenCalledOnce();
    });

    it("propagates repository errors", async () => {
        const { useCase, repository } = createTestEnvironment();

        vi.mocked(repository.delete).mockRejectedValueOnce(
            new Error("Database error")
        );

        await expect(
            useCase.execute({ id: projectId })
        ).rejects.toThrow("Database error");
    });
});