import { afterEach, describe, expect, it } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
    createSqliteTaskRepository,
    initialSchemaMigration
} from "@sephira/storage-sqlite";

import {
    createTaskUseCase,
    NodeSqliteDatabaseManager,
    InMemoryEventBus
} from "../src/index.js";

import { TaskCreatedEvent } from "@sephira/core";

describe("createTaskUseCase", () => {
    let directory: string | null = null;
    let manager: NodeSqliteDatabaseManager | null = null;

    afterEach(async () => {
        if (manager) {
            await manager.close();
            manager = null;
        }

        if (directory) {
            await rm(directory, { recursive: true, force: true });
            directory = null;
        }
    });

    it("publishes TaskCreatedEvent after creating and persisting a task", async () => {
        directory = await mkdtemp(join(tmpdir(), "sephira-events-"));

        manager = new NodeSqliteDatabaseManager(
            join(directory, "sephira.sqlite"),
            [initialSchemaMigration]
        );

        await manager.initialize();

        const eventBus = new InMemoryEventBus();
        const receivedEvents: TaskCreatedEvent[] = [];

        eventBus.subscribe<TaskCreatedEvent>(
            "task.created",
            (event) => {
                receivedEvents.push(event);
            }
        );

        const createTask = createTaskUseCase(
            manager,
            eventBus
        );

        const createdTask = await createTask.execute({
            title: "Build Sephira",
            description: "Test domain event integration"
        });

        expect(receivedEvents).toHaveLength(1);

        const event = receivedEvents[0]!;

        expect(event.eventType).toBe("task.created");
        expect(event.aggregateId).toBe(createdTask.id);
        expect(event.title).toBe("Build Sephira");
        expect(event.eventId).toBeTruthy();
        expect(event.occurredAt).toBeInstanceOf(Date);
    });

    it("creates and automatically persists a task", async () => {
        directory = await mkdtemp(join(tmpdir(), "sephira-test-"));

        const databasePath = join(directory, "sephira.sqlite");

        manager = new NodeSqliteDatabaseManager(
            databasePath,
            [initialSchemaMigration]
        );

        await manager.initialize();

        const createTask = createTaskUseCase(manager);

        const createdTask = await createTask.execute({
            title: "First real Sephira task",
            description: "Test Node.js integration"
        });

        expect(createdTask.id).toMatch(
            /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
        );

        const secondManager = new NodeSqliteDatabaseManager(
            databasePath,
            [initialSchemaMigration]
        );

        try {
            await secondManager.initialize();

            const repository = createSqliteTaskRepository(
                secondManager.connection
            );

            const restoredTask = await repository.findById(
                createdTask.id
            );

            expect(restoredTask).not.toBeNull();
            expect(restoredTask?.title).toBe(
                "First real Sephira task"
            );
            expect(restoredTask?.description).toBe(
                "Test Node.js integration"
            );
        } finally {
            await secondManager.close();
        }
    });
});
