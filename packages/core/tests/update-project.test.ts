import { describe, it, expect, vi } from "vitest";
import {
    UpdateProject,
    FixedClock,
    Project,
    NotFoundError,
    ValidationError
} from "../src/index.js";
import type {
    Repository,
    UnitOfWork,
    EntityId
} from "../src/index.js";

describe("UpdateProject", () => {
    const now = new Date("2026-12-16T10:00:00.000Z");
    const projectId = "project-1" as EntityId;

    function createTestEnvironment() {
        const originalProject = new Project({
            id: projectId,
            title: "Old title",
            description: "Old description",
            createdAt: new Date("2026-12-15T10:00:00.000Z"),
            updatedAt: new Date("2026-12-15T10:00:00.000Z")
        });

        const projects = new Map<EntityId, Project>([
            [projectId, originalProject]
        ]);

        const repository: Repository<Project> = {
            findById: vi.fn(async (id) => projects.get(id) ?? null),
            findAll: vi.fn(async () => [...projects.values()]),
            save: vi.fn(async (project) => {
                projects.set(project.id, project);
            }),
            delete: vi.fn(async (id) => {
                projects.delete(id);
            }),
            exists: vi.fn(async (id) => projects.has(id))
        };

        const unitOfWork: UnitOfWork = {
            execute: vi.fn(async (operation) => operation())
        };

        const useCase = new UpdateProject(
            repository,
            unitOfWork,
            new FixedClock(now)
        );

        return { useCase, repository, unitOfWork, projects, originalProject };
    }

    it("updates the project title", async () => {
        const { useCase } = createTestEnvironment();

        const updated = await useCase.execute({
            id: projectId,
            title: "New title"
        });

        expect(updated.title).toBe("New title");
        expect(updated.description).toBe("Old description");
    });

    it("updates the project description", async () => {
        const { useCase } = createTestEnvironment();

        const updated = await useCase.execute({
            id: projectId,
            description: "New description"
        });

        expect(updated.description).toBe("New description");
        expect(updated.title).toBe("Old title");
    });

    it("updates the project status", async () => {
        const { useCase } = createTestEnvironment();

        const updated = await useCase.execute({
            id: projectId,
            status: "on_hold"
        });

        expect(updated.status).toBe("on_hold");
    });

    it("updates multiple fields at once", async () => {
        const { useCase } = createTestEnvironment();

        const updated = await useCase.execute({
            id: projectId,
            title: "New title",
            description: "New description",
            status: "completed"
        });

        expect(updated.title).toBe("New title");
        expect(updated.description).toBe("New description");
        expect(updated.status).toBe("completed");
    });

    it("updates updatedAt but preserves createdAt", async () => {
        const { useCase } = createTestEnvironment();

        const updated = await useCase.execute({
            id: projectId,
            title: "New title"
        });

        expect(updated.updatedAt).toEqual(now);
        expect(updated.createdAt).toEqual(
            new Date("2026-12-15T10:00:00.000Z")
        );
    });

    it("does not mutate the original project", async () => {
        const { useCase, originalProject } = createTestEnvironment();

        await useCase.execute({
            id: projectId,
            title: "New title"
        });

        expect(originalProject.title).toBe("Old title");
    });

    it("throws when the project does not exist", async () => {
        const { useCase } = createTestEnvironment();

        await expect(
            useCase.execute({ id: "missing" as EntityId, title: "New title" })
        ).rejects.toBeInstanceOf(NotFoundError);
    });

    it("rejects an empty update", async () => {
        const { useCase } = createTestEnvironment();

        await expect(
            useCase.execute({ id: projectId })
        ).rejects.toBeInstanceOf(ValidationError);
    });

    it("rejects an invalid status", async () => {
        const { useCase } = createTestEnvironment();

        await expect(
            useCase.execute({
                id: projectId,
                status: "invalid" as "active"
            })
        ).rejects.toBeInstanceOf(ValidationError);
    });

    it("executes inside UnitOfWork", async () => {
        const { useCase, unitOfWork } = createTestEnvironment();

        await useCase.execute({
            id: projectId,
            title: "New title"
        });

        expect(unitOfWork.execute).toHaveBeenCalledOnce();
    });
});