import { describe, it, expect, vi } from "vitest";

import {
    CreateProject,
    FixedClock,
    ValidationError
} from "../src/index.js";

import type {
    Project,
    Repository,
    UnitOfWork,
    IdGenerator,
    EntityId
} from "../src/index.js";

import type { OutboxRepository } from "../src/application/ports/outbox-repository.js";
import type { SerializedDomainEvent } from "../src/domain/events/serialized-domain-event.js";

describe("CreateProject", () => {
    const now = new Date("2026-12-16T10:00:00.000Z");
    const projectId = "project-1" as EntityId;

    function createTestEnvironment() {
        const projects: Project[] = [];

        const repository: Repository<Project> = {
            findById: vi.fn(async (id) =>
                projects.find((project) => project.id === id) ?? null
            ),

            findAll: vi.fn(async () => projects),

            save: vi.fn(async (project) => {
                projects.push(project);
            }),

            delete: vi.fn(async (id) => {
                const index = projects.findIndex(
                    (project) => project.id === id
                );

                if (index !== -1) {
                    projects.splice(index, 1);
                }
            }),

            exists: vi.fn(async (id) =>
                projects.some((project) => project.id === id)
            )
        };

        const unitOfWork: UnitOfWork = {
            execute: vi.fn(async (operation) => operation())
        };

        const idGenerator: IdGenerator = {
            generate: vi.fn(() => projectId)
        };

        const useCase = new CreateProject(
            repository,
            unitOfWork,
            idGenerator,
            new FixedClock(now)
        );

        return {
            useCase,
            repository,
            unitOfWork,
            idGenerator,
            projects
        };
    }

    function createOutboxRepository() {
        const enqueue = vi.fn(
            async (_event: SerializedDomainEvent): Promise<void> => {}
        );

        const outboxRepository = {
            enqueue,
            findPending: vi.fn(async () => []),
            markAsProcessed: vi.fn(async () => {}),
            recordFailure: vi.fn(async () => {})
        } satisfies OutboxRepository;

        return {
            outboxRepository,
            enqueue
        };
    }

    it("creates and saves a project", async () => {
        const { useCase, projects } = createTestEnvironment();

        const project = await useCase.execute({
            title: "My project",
            description: "Project description"
        });

        expect(project.title).toBe("My project");
        expect(project.description).toBe("Project description");
        expect(project.status).toBe("active");
        expect(project.id).toBe(projectId);
        expect(projects).toHaveLength(1);
        expect(projects[0]).toBe(project);
    });

    it("uses the generated ID", async () => {
        const { useCase, idGenerator } = createTestEnvironment();

        await useCase.execute({ title: "My project" });

        expect(idGenerator.generate).toHaveBeenCalledOnce();
    });

    it("executes saving inside UnitOfWork", async () => {
        const { useCase, unitOfWork } = createTestEnvironment();

        await useCase.execute({ title: "My project" });

        expect(unitOfWork.execute).toHaveBeenCalledOnce();
    });

    it("rejects an empty title", async () => {
        const { useCase } = createTestEnvironment();

        await expect(
            useCase.execute({ title: "   " })
        ).rejects.toBeInstanceOf(ValidationError);
    });

    it("propagates repository errors", async () => {
        const { useCase, repository } = createTestEnvironment();

        vi.mocked(repository.save).mockRejectedValueOnce(
            new Error("Database error")
        );

        await expect(
            useCase.execute({ title: "My project" })
        ).rejects.toThrow("Database error");
    });

    it("enqueues ProjectCreatedEvent after saving the project", async () => {
        const {
            repository,
            unitOfWork,
            projects
        } = createTestEnvironment();

        const { outboxRepository, enqueue } =
            createOutboxRepository();

        const idGenerator: IdGenerator = {
            generate: vi.fn()
                .mockReturnValueOnce(projectId)
                .mockReturnValueOnce("event-1" as EntityId)
        };

        const useCase = new CreateProject(
            repository,
            unitOfWork,
            idGenerator,
            new FixedClock(now),
            outboxRepository
        );

        const project = await useCase.execute({
            title: "Build Sephira"
        });

        expect(projects).toHaveLength(1);
        expect(enqueue).toHaveBeenCalledOnce();

        const event = enqueue.mock.calls[0]![0];

        expect(event.eventType).toBe("project.created");
        expect(event.eventId).toBe("event-1");
        expect(event.aggregateId).toBe(projectId);
        expect(event.occurredAt).toBe(now.toISOString());
        expect(event.payload).toEqual({
            title: "Build Sephira"
        });

        expect(unitOfWork.execute).toHaveBeenCalledOnce();
    });

    it("does not enqueue an event when saving fails", async () => {
        const { repository, unitOfWork, projects } =
            createTestEnvironment();

        const { outboxRepository, enqueue } =
            createOutboxRepository();

        vi.mocked(repository.save).mockRejectedValueOnce(
            new Error("Database error")
        );

        const useCase = new CreateProject(
            repository,
            unitOfWork,
            {
                generate: vi.fn().mockReturnValue(projectId)
            },
            new FixedClock(now),
            outboxRepository
        );

        await expect(
            useCase.execute({ title: "Build Sephira" })
        ).rejects.toThrow("Database error");

        expect(enqueue).not.toHaveBeenCalled();
        expect(projects).toHaveLength(0);
    });

    it("propagates Outbox errors", async () => {
        const { repository, unitOfWork, projects } =
            createTestEnvironment();

        const { outboxRepository } = createOutboxRepository();

        vi.mocked(outboxRepository.enqueue).mockRejectedValueOnce(
            new Error("Outbox error")
        );

        const useCase = new CreateProject(
            repository,
            unitOfWork,
            {
                generate: vi.fn()
                    .mockReturnValueOnce(projectId)
                    .mockReturnValueOnce("event-1" as EntityId)
            },
            new FixedClock(now),
            outboxRepository
        );

        await expect(
            useCase.execute({ title: "Build Sephira" })
        ).rejects.toThrow("Outbox error");
    });
});
