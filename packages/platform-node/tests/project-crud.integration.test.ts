import { describe, it, expect, afterEach } from "vitest";

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
    SystemClock,
    NotFoundError,
    ProjectCreatedEvent,
    ProjectUpdatedEvent,
    ProjectDeletedEvent
} from "@sephira/core";

import { defaultMigrations } from "@sephira/storage-sqlite";

import {
    NodeSqliteDatabaseManager,
    InMemoryEventBus,
    OutboxDispatcher,
    createProjectUseCase,
    createUpdateProjectUseCase,
    createDeleteProjectUseCase,
    createGetProjectUseCase,
    createListProjectsUseCase
} from "../src/index.js";

describe("Project CRUD integration", () => {
    let manager: NodeSqliteDatabaseManager | undefined;
    let directory: string | undefined;

    afterEach(async () => {
        await manager?.close();
        manager = undefined;

        if (directory) {
            await rm(directory, { recursive: true, force: true });
            directory = undefined;
        }
    });

    it("completes the project lifecycle using SQLite", async () => {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-project-crud-")
        );

        const databasePath = join(directory, "sephira.sqlite");

        manager = new NodeSqliteDatabaseManager(
            databasePath,
            defaultMigrations
        );

        await manager.initialize();

        const createProject = createProjectUseCase(manager);

        const created = await createProject.execute({
            title: "Learn TypeScript",
            description: "Study TypeScript and build projects"
        });

        expect(created.title).toBe("Learn TypeScript");
        expect(created.status).toBe("active");
        expect(created.id).toBeTruthy();

        const getProject = createGetProjectUseCase(manager);

        const found = await getProject.execute({
            id: created.id
        });

        expect(found.id).toBe(created.id);
        expect(found.title).toBe("Learn TypeScript");

        const updateProject = createUpdateProjectUseCase(manager);

        const updated = await updateProject.execute({
            id: created.id,
            title: "Master TypeScript",
            status: "on_hold"
        });

        expect(updated.title).toBe("Master TypeScript");
        expect(updated.status).toBe("on_hold");

        const listProjects = createListProjectsUseCase(manager);

        const projects = await listProjects.execute();

        expect(projects).toHaveLength(1);
        expect(projects[0]?.title).toBe("Master TypeScript");

        const deleteProject = createDeleteProjectUseCase(manager);

        await deleteProject.execute({
            id: created.id
        });

        const remainingProjects = await listProjects.execute();

        expect(remainingProjects).toHaveLength(0);

        await expect(
            getProject.execute({ id: created.id })
        ).rejects.toBeInstanceOf(NotFoundError);
    });

    it("publishes ProjectCreatedEvent after creating and persisting a project", async () => {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-project-events-")
        );

        manager = new NodeSqliteDatabaseManager(
            join(directory, "sephira.sqlite"),
            defaultMigrations
        );

        await manager.initialize();

        const eventBus = new InMemoryEventBus();
        const receivedEvents: ProjectCreatedEvent[] = [];

        eventBus.subscribe<ProjectCreatedEvent>(
            "project.created",
            (event) => {
                receivedEvents.push(event);
            }
        );

        const createProject = createProjectUseCase(manager);

        const created = await createProject.execute({
            title: "Build Sephira",
            description: "Test project event integration"
        });

        expect(receivedEvents).toHaveLength(0);

        const dispatcher = new OutboxDispatcher(
            manager.outboxRepository,
            eventBus,
            new SystemClock()
        );

        const dispatchResult = await dispatcher.dispatchPending();

        expect(dispatchResult).toEqual({
            processed: 1,
            failed: 0
        });

        expect(receivedEvents).toHaveLength(1);

        const event = receivedEvents[0]!;

        expect(event.eventType).toBe("project.created");
        expect(event.aggregateId).toBe(created.id);
        expect(event.title).toBe("Build Sephira");
        expect(event.eventId).toBeTruthy();
        expect(event.occurredAt).toBeInstanceOf(Date);

        const getProject = createGetProjectUseCase(manager);

        const restored = await getProject.execute({
            id: created.id
        });

        expect(restored.id).toBe(created.id);
        expect(restored.title).toBe("Build Sephira");
    });

    it("publishes ProjectUpdatedEvent after updating and persisting a project", async () => {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-project-updated-")
        );

        manager = new NodeSqliteDatabaseManager(
            join(directory, "sephira.sqlite"),
            defaultMigrations
        );

        await manager.initialize();

        const eventBus = new InMemoryEventBus();
        const receivedEvents: ProjectUpdatedEvent[] = [];

        eventBus.subscribe<ProjectUpdatedEvent>(
            "project.updated",
            (event) => {
                receivedEvents.push(event);
            }
        );

        const createDispatcher = new OutboxDispatcher(
            manager.outboxRepository,
            eventBus,
            new SystemClock()
        );

        const created = await createProjectUseCase(manager).execute({
            title: "Original project",
            description: "Original description"
        });

        const createDispatchResult =
            await createDispatcher.dispatchPending();

        expect(createDispatchResult).toEqual({
            processed: 1,
            failed: 0
        });

        const updateProject = createUpdateProjectUseCase(manager);

        const updated = await updateProject.execute({
            id: created.id,
            title: "Updated project",
            description: "Updated description",
            status: "completed"
        });

        expect(receivedEvents).toHaveLength(0);

        const updateDispatchResult =
            await createDispatcher.dispatchPending();

        expect(updateDispatchResult).toEqual({
            processed: 1,
            failed: 0
        });

        expect(receivedEvents).toHaveLength(1);

        const event = receivedEvents[0]!;

        expect(event.eventType).toBe("project.updated");
        expect(event.aggregateId).toBe(created.id);
        expect(event.title).toBe("Updated project");
        expect(event.description).toBe("Updated description");
        expect(event.status).toBe("completed");
        expect(event.eventId).toBeTruthy();
        expect(event.occurredAt).toBeInstanceOf(Date);

        expect(updated.title).toBe("Updated project");
        expect(updated.description).toBe("Updated description");
        expect(updated.status).toBe("completed");

        const restored = await createGetProjectUseCase(manager).execute({
            id: created.id
        });

        expect(restored.title).toBe("Updated project");
        expect(restored.description).toBe("Updated description");
        expect(restored.status).toBe("completed");
    });

    it("publishes ProjectDeletedEvent after deleting a project", async () => {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-project-deleted-")
        );

        manager = new NodeSqliteDatabaseManager(
            join(directory, "sephira.sqlite"),
            defaultMigrations
        );

        await manager.initialize();

        const eventBus = new InMemoryEventBus();
        const receivedEvents: ProjectDeletedEvent[] = [];

        eventBus.subscribe<ProjectDeletedEvent>(
            "project.deleted",
            (event) => {
                receivedEvents.push(event);
            }
        );

        const dispatcher = new OutboxDispatcher(
            manager.outboxRepository,
            eventBus,
            new SystemClock()
        );

        const created = await createProjectUseCase(manager).execute({
            title: "Project to delete",
            description: "Test deletion event"
        });

        const createDispatchResult =
            await dispatcher.dispatchPending();

        expect(createDispatchResult).toEqual({
            processed: 1,
            failed: 0
        });

        const deleteProject = createDeleteProjectUseCase(manager);

        await deleteProject.execute({
            id: created.id
        });

        expect(receivedEvents).toHaveLength(0);

        const deleteDispatchResult =
            await dispatcher.dispatchPending();

        expect(deleteDispatchResult).toEqual({
            processed: 1,
            failed: 0
        });

        const remainingProjects = await createListProjectsUseCase(
            manager
        ).execute();

        expect(remainingProjects).toHaveLength(0);

        await expect(
            createGetProjectUseCase(manager).execute({
                id: created.id
            })
        ).rejects.toBeInstanceOf(NotFoundError);

        expect(receivedEvents).toHaveLength(1);

        const event = receivedEvents[0]!;

        expect(event).toBeInstanceOf(ProjectDeletedEvent);
        expect(event.eventType).toBe("project.deleted");
        expect(event.aggregateId).toBe(created.id);
        expect(event.title).toBe("Project to delete");
        expect(event.eventId).toBeTruthy();
        expect(event.occurredAt).toBeInstanceOf(Date);
    });
});
