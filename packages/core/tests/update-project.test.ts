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
    EntityId,
    IdGenerator,
    OutboxRepository,
    SerializedDomainEvent
} from "../src/index.js";

describe("UpdateProject", () => {
    const now = new Date("2026-12-16T10:00:00.000Z");
    const projectId = "project-1" as EntityId;

    function createOutboxRepository() {
        const enqueue = vi.fn(
            async (_event: SerializedDomainEvent) => {}
        );

        const outboxRepository: OutboxRepository = {
            enqueue,
            findPending: vi.fn(async () => []),
            markAsProcessed: vi.fn(async () => {}),
            recordFailure: vi.fn(async () => {})
        };

        return {
            outboxRepository,
            enqueue
        };
    }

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

        const idGenerator: IdGenerator = {
            generate: vi.fn().mockReturnValue("event-1")
        };

        const {
            outboxRepository,
            enqueue
        } = createOutboxRepository();

        const useCase = new UpdateProject(
            repository,
            unitOfWork,
            new FixedClock(now),
            idGenerator,
            outboxRepository
        );

        return {
            useCase,
            repository,
            unitOfWork,
            projects,
            originalProject,
            idGenerator,
            outboxRepository,
            enqueue
        };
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
            useCase.execute({
                id: "missing" as EntityId,
                title: "New title"
            })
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

    it("enqueues ProjectUpdatedEvent after saving the project", async () => {
        const {
            useCase,
            enqueue,
            idGenerator
        } = createTestEnvironment();

        const updated = await useCase.execute({
            id: projectId,
            title: "Updated project",
            description: "Updated description",
            status: "completed"
        });

        expect(enqueue).toHaveBeenCalledOnce();

        const event = enqueue.mock.calls[0]![0];

        expect(event.eventType).toBe("project.updated");
        expect(event.eventId).toBe("event-1");
        expect(event.aggregateId).toBe(projectId);
        expect(event.occurredAt).toBe(now.toISOString());
        expect(event.version).toBe(1);
        expect(event.payload).toEqual({
            title: "Updated project",
            description: "Updated description",
            status: "completed"
        });

        expect(idGenerator.generate).toHaveBeenCalledOnce();
        expect(updated.title).toBe("Updated project");
    });

    it("does not enqueue an event when saving fails", async () => {
        const {
            useCase,
            repository,
            enqueue
        } = createTestEnvironment();

        vi.spyOn(repository, "save").mockRejectedValue(
            new Error("Database error")
        );

        await expect(
            useCase.execute({
                id: projectId,
                title: "Updated project"
            })
        ).rejects.toThrow("Database error");

        expect(enqueue).not.toHaveBeenCalled();
    });

    it("propagates Outbox errors", async () => {
        const {
            useCase,
            enqueue
        } = createTestEnvironment();

        enqueue.mockRejectedValue(
            new Error("Outbox error")
        );

        await expect(
            useCase.execute({
                id: projectId,
                title: "Updated project"
            })
        ).rejects.toThrow("Outbox error");

        expect(enqueue).toHaveBeenCalledOnce();
    });
});
