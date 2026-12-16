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
    EntityId,
    EventBus,
    DomainEvent
} from "../src/index.js";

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

    it("publishes ProjectCreatedEvent after saving the project", async () => {
        const {
            projects,
            repository,
            unitOfWork
        } = createTestEnvironment();

        const publishedEvents: DomainEvent[] = [];

        const publish = vi.fn(async (event: DomainEvent) => {
            publishedEvents.push(event);
        });

        const eventBus: EventBus = {
            publish,
            subscribe: () => () => { }
        };

        const useCase = new CreateProject(
            repository,
            unitOfWork,
            {
                generate: vi.fn()
                    .mockReturnValueOnce(projectId)
                    .mockReturnValueOnce("event-1" as EntityId)
            },
            new FixedClock(now),
            eventBus
        );

        await useCase.execute({
            title: "Build Sephira"
        });

        expect(publishedEvents).toHaveLength(1);

        const event = publishedEvents[0]!;

        expect(event.eventType).toBe("project.created");
        expect(event.aggregateId).toBe(projectId);
        expect((event as DomainEvent & { title: string }).title)
            .toBe("Build Sephira");

        expect(projects).toHaveLength(1);
        expect(unitOfWork.execute).toHaveBeenCalledOnce();
    });

    it("does not publish an event when saving fails", async () => {
        const { repository, unitOfWork } = createTestEnvironment();

        vi.mocked(repository.save).mockRejectedValueOnce(
            new Error("Database error")
        );

        const publish = vi.fn(async (_event: DomainEvent) => { });

        const eventBus: EventBus = {
            publish,
            subscribe: () => () => { }
        };

        const useCase = new CreateProject(
            repository,
            unitOfWork,
            {
                generate: vi.fn().mockReturnValue(projectId)
            },
            new FixedClock(now),
            eventBus
        );

        await expect(
            useCase.execute({ title: "Build Sephira" })
        ).rejects.toThrow("Database error");

        expect(publish).not.toHaveBeenCalled();
    });
});
