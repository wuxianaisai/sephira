import { afterEach, describe, expect, it } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
    createSqliteTaskRepository,
    defaultMigrations
} from "@sephira/storage-sqlite";

import {
    createTaskUseCase,
    NodeSqliteDatabaseManager
} from "../src/index.js";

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

    it("enqueues TaskCreatedEvent after creating a task", async () => {
        directory = await mkdtemp(join(tmpdir(), "sephira-events-"));

        manager = new NodeSqliteDatabaseManager(
            join(directory, "sephira.sqlite"),
            defaultMigrations
        );

        await manager.initialize();

        const createTask = createTaskUseCase(manager);

        const createdTask = await createTask.execute({
            title: "Build Sephira",
            description: "Test transactional outbox integration"
        });

        const pendingMessages =
            await manager.outboxRepository.findPending(
                new Date(Date.now() + 1000),
                10
            );

        expect(pendingMessages).toHaveLength(1);

        const message = pendingMessages[0]!;
        const event = message.event;

        expect(event.eventType).toBe("task.created");
        expect(event.aggregateId).toBe(createdTask.id);
        expect(event.eventId).toBeTruthy();
        expect(event.occurredAt).toBeTruthy();
        expect(event.payload).toMatchObject({
            title: "Build Sephira"
        });

        expect(message.attempts).toBe(0);
        expect(message.processedAt).toBeNull();
    });

    it("creates and automatically persists a task", async () => {
        directory = await mkdtemp(join(tmpdir(), "sephira-test-"));

        const databasePath = join(directory, "sephira.sqlite");

        manager = new NodeSqliteDatabaseManager(
            databasePath,
            defaultMigrations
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
            defaultMigrations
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

            const pendingMessages =
                await secondManager.outboxRepository.findPending(
                    new Date(Date.now() + 1000),
                    10
                );

            expect(pendingMessages).toHaveLength(1);
            expect(pendingMessages[0]?.event.aggregateId).toBe(
                createdTask.id
            );
        } finally {
            await secondManager.close();
        }
    });
});
