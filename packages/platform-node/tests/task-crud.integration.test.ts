import { describe, it, expect, afterEach } from "vitest";
import {
    NodeSqliteDatabaseManager,
    createTaskUseCase,
    createUpdateTaskUseCase,
    createDeleteTaskUseCase,
    createGetTaskUseCase,
    createListTasksUseCase
} from "../src/index.js";
import { initialSchemaMigration } from "@sephira/storage-sqlite";
import type { EntityId } from "@sephira/core";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

describe("Task CRUD integration", () => {
    let directory: string;
    let manager: NodeSqliteDatabaseManager;

    afterEach(async () => {
        await manager?.close();
        if (directory) {
            await rm(directory, { recursive: true, force: true });
        }
    });

    it("should create, read, update, list and delete tasks", async () => {
        directory = await mkdtemp(join(tmpdir(), "sephira-crud-"));
        manager = new NodeSqliteDatabaseManager(
            join(directory, "sephira.sqlite"),
            [initialSchemaMigration]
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
        const found = await getTask.execute({ id: created.id });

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

        const deletedTask = await getTask.execute({ id: created.id }).catch(() => null);

        expect(deletedTask).toBeNull();

        const remainingTasks = await createListTasksUseCase(manager).execute();

        expect(remainingTasks).toHaveLength(0);
    });
});