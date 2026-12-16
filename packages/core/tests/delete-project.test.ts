import { describe, it, expect, vi } from "vitest";

import {
    DeleteProject,
    FixedClock,
    Project,
    NotFoundError,
    ProjectDeletedEvent
} from "../src/index.js";

import type {
    Repository,
    UnitOfWork,
    EntityId,
    EventBus,
    DomainEvent,
    IdGenerator
} from "../src/index.js";

describe("DeleteProject", () => {
    const projectId = "project-1" as EntityId;
    const fixedDate = new Date("2026-12-16T10:00:00.000Z");

    function createTestEnvironment() {
        const project = new Project({
            id: projectId,
            title: "Test project",
            createdAt: new Date("2026-12-15T10:00:00.000Z"),
            updatedAt: new Date("2026-12-15T10:00:00.000Z")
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

        const clock = new FixedClock(fixedDate);

        const useCase = new DeleteProject(
            repository,
            unitOfWork,
            clock
        );

        return { useCase, repository, unitOfWork, projects, clock };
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

    it("publishes ProjectDeletedEvent after successful deletion", async () => {
        const { repository, unitOfWork, projects, clock } =
            createTestEnvironment();

        const publishedEvents: DomainEvent[] = [];

        const eventBus: EventBus = {
            publish: vi.fn(async (event: DomainEvent) => {
                publishedEvents.push(event);
            }),
            subscribe: vi.fn(() => () => {})
        };

        const idGenerator: IdGenerator = {
            generate: vi.fn(() => "event-1" as EntityId)
        };

        const useCase = new DeleteProject(
            repository,
            unitOfWork,
            clock,
            idGenerator,
            eventBus
        );

        await useCase.execute({ id: projectId });

        expect(projects.has(projectId)).toBe(false);
        expect(eventBus.publish).toHaveBeenCalledOnce();

        const event = publishedEvents[0]!;

        expect(event).toBeInstanceOf(ProjectDeletedEvent);
        expect(event.eventType).toBe("project.deleted");
        expect(event.eventId).toBe("event-1");
        expect(event.aggregateId).toBe(projectId);
        expect(event.occurredAt).toEqual(fixedDate);
        expect((event as ProjectDeletedEvent).title).toBe("Test project");
    });

    it("does not publish an event when deletion fails", async () => {
        const { repository, unitOfWork, clock } = createTestEnvironment();

        vi.mocked(repository.delete).mockRejectedValueOnce(
            new Error("Database error")
        );

        const eventBus: EventBus = {
            publish: vi.fn(async (_event: DomainEvent) => {}),
            subscribe: vi.fn(() => () => {})
        };

        const idGenerator: IdGenerator = {
            generate: vi.fn(() => "event-2" as EntityId)
        };

        const useCase = new DeleteProject(
            repository,
            unitOfWork,
            clock,
            idGenerator,
            eventBus
        );

        await expect(
            useCase.execute({ id: projectId })
        ).rejects.toThrow("Database error");

        expect(eventBus.publish).not.toHaveBeenCalled();
    });

    it("does not publish an event when the project does not exist", async () => {
        const { repository, unitOfWork, clock } = createTestEnvironment();

        const eventBus: EventBus = {
            publish: vi.fn(async (_event: DomainEvent) => {}),
            subscribe: vi.fn(() => () => {})
        };

        const idGenerator: IdGenerator = {
            generate: vi.fn(() => "event-3" as EntityId)
        };

        const useCase = new DeleteProject(
            repository,
            unitOfWork,
            clock,
            idGenerator,
            eventBus
        );

        await expect(
            useCase.execute({ id: "missing" as EntityId })
        ).rejects.toBeInstanceOf(NotFoundError);

        expect(eventBus.publish).not.toHaveBeenCalled();
    });

    it("requires an IdGenerator before starting the transaction when EventBus is configured", async () => {
        const { repository, unitOfWork, clock } = createTestEnvironment();

        const eventBus: EventBus = {
            publish: vi.fn(async (_event: DomainEvent) => {}),
            subscribe: vi.fn(() => () => {})
        };

        const useCase = new DeleteProject(
            repository,
            unitOfWork,
            clock,
            undefined,
            eventBus
        );

        await expect(
            useCase.execute({ id: projectId })
        ).rejects.toThrow(
            "IdGenerator is required when EventBus is provided"
        );

        expect(unitOfWork.execute).not.toHaveBeenCalled();
        expect(repository.delete).not.toHaveBeenCalled();
    });
});
