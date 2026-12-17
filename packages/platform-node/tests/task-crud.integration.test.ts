import { describe, it, expect, afterEach } from "vitest";

import {
    NodeSqliteDatabaseManager,
    InMemoryEventBus,
    OutboxDispatcher,
    createTaskUseCase,
    createUpdateTaskUseCase,
    createDeleteTaskUseCase,
    createGetTaskUseCase,
    createListTasksUseCase
} from "../src/index.js";

import {
    defaultMigrations
} from "@sephira/storage-sqlite";

import {
    TaskDeletedEvent,
    SystemClock
} from "@sephira/core";

import type { EntityId } from "@sephira/core";

import {
    mkdtemp,
    rm
} from "node:fs/promises";

import { tmpdir } from "node:os";
import { join } from "node:path";

describe("Task CRUD integration", () => {
    let directory: string;
    let manager: NodeSqliteDatabaseManager;

    afterEach(async () => {
        await manager?.close();

        if (directory) {
            await rm(directory, {
                recursive: true,
                force: true
            });
        }
    });

    it("should create, read, update, list and delete tasks", async () => {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-crud-")
        );

        manager = new NodeSqliteDatabaseManager(
            join(directory, "sephira.sqlite"),
            defaultMigrations
        );

        await manager.initialize();

        // Create
        const created = await createTaskUseCase(manager).execute({
            title: "Learn TypeScript",
            description: "Study advanced TypeScript"
        });

        expect(created.title).toBe("Learn TypeScript");

        // Get
        const getTask = createGetTaskUseCase(manager);

        const found = await getTask.execute({
            id: created.id
        });

        expect(found.title).toBe("Learn TypeScript");

        // Update
        const updated = await createUpdateTaskUseCase(manager).execute({
            id: created.id,
            title: "Master TypeScript",
            status: "in_progress"
        });

        expect(updated.title).toBe("Master TypeScript");
        expect(updated.status).toBe("in_progress");

        // List
        const tasks = await createListTasksUseCase(manager).execute();

        expect(tasks).toHaveLength(1);
        expect(tasks[0]?.id).toBe(created.id);

        // Delete
        await createDeleteTaskUseCase(manager).execute({
            id: created.id as EntityId
        });

        const deletedTask = await getTask
            .execute({ id: created.id })
            .catch(() => null);

        expect(deletedTask).toBeNull();

        const remainingTasks = await createListTasksUseCase(
            manager
        ).execute();

        expect(remainingTasks).toHaveLength(0);
    });

    it("should publish TaskDeletedEvent after deleting a task", async () => {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-delete-event-")
        );

        manager = new NodeSqliteDatabaseManager(
            join(directory, "sephira.sqlite"),
            defaultMigrations
        );

        await manager.initialize();

        const eventBus = new InMemoryEventBus();

        let receivedEvent: TaskDeletedEvent | undefined;

        eventBus.subscribe<TaskDeletedEvent>(
            "task.deleted",
            (event) => {
                receivedEvent = event;
            }
        );

        // Create
        const created = await createTaskUseCase(manager).execute({
            title: "Task to delete",
            description: "Test deletion event"
        });

        // Deliver TaskCreatedEvent from the Outbox.
        const dispatcher = new OutboxDispatcher(
            manager.outboxRepository,
            eventBus,
            new SystemClock()
        );

        const createDispatchResult = await dispatcher.dispatchPending();

        expect(createDispatchResult).toEqual({
            processed: 1,
            failed: 0
        });

        // Delete
        await createDeleteTaskUseCase(manager).execute({
            id: created.id
        });

        // Deliver TaskDeletedEvent from the Outbox.
        const deleteDispatchResult = await dispatcher.dispatchPending();

        expect(deleteDispatchResult).toEqual({
            processed: 1,
            failed: 0
        });

        // Verify database
        const remainingTasks = await createListTasksUseCase(
            manager
        ).execute();

        expect(remainingTasks).toHaveLength(0);

        // Verify event
        expect(receivedEvent).toBeInstanceOf(TaskDeletedEvent);
        expect(receivedEvent?.eventType).toBe("task.deleted");
        expect(receivedEvent?.aggregateId).toBe(created.id);
        expect(receivedEvent?.title).toBe("Task to delete");
        expect(receivedEvent?.eventId).toBeTruthy();
        expect(receivedEvent?.occurredAt).toBeInstanceOf(Date);
    });
});
