import { afterEach, describe, expect, it } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
    createTaskUseCase,
    NodeSqliteDatabaseManager
} from "../src/index.js";

import {
    createSqliteTaskRepository,
    initialSchemaMigration
} from "@sephira/storage-sqlite";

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
