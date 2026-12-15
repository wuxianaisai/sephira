import { afterEach, describe, expect, it } from "vitest";

import {
    CreateTask,
    FixedClock,
    toEntityId
} from "@sephira/core";

import {
    SqliteDatabase,
    MigrationRunner,
    initialSchemaMigration,
    SqliteUnitOfWork,
    createSqliteTaskRepository
} from "@sephira/storage-sqlite";

describe("CreateTask integration", () => {
    let database: SqliteDatabase;

    afterEach(() => {
        database?.close();
    });

    it("creates, saves and restores a task from SQLite", async () => {
        database = new SqliteDatabase();
        await database.initialize();

        new MigrationRunner(
            database.connection,
            [initialSchemaMigration]
        ).run();

        const repository = createSqliteTaskRepository(
            database.connection
        );

        const unitOfWork = new SqliteUnitOfWork(
            database.connection
        );

        const clock = new FixedClock(
            new Date("2026-12-15T10:00:00.000Z")
        );

        const idGenerator = {
            generate: () => toEntityId("task-1")
        };

        const createTask = new CreateTask(
            repository,
            unitOfWork,
            idGenerator,
            clock
        );

        const createdTask = await createTask.execute({
            title: "Build Sephira",
            description: "Complete the first vertical feature"
        });

        const restoredTask = await repository.findById("task-1");

        expect(restoredTask).not.toBeNull();
        expect(restoredTask).toEqual(createdTask);
        expect(restoredTask?.title).toBe("Build Sephira");
        expect(restoredTask?.description).toBe(
            "Complete the first vertical feature"
        );
        expect(restoredTask?.status).toBe("todo");
        expect(restoredTask?.createdAt).toEqual(
            new Date("2026-12-15T10:00:00.000Z")
        );
    });

    it("does not return a task for an unknown ID", async () => {
        database = new SqliteDatabase();
        await database.initialize();

        new MigrationRunner(
            database.connection,
            [initialSchemaMigration]
        ).run();

        const repository = createSqliteTaskRepository(
            database.connection
        );

        const task = await repository.findById("missing-task");

        expect(task).toBeNull();
    });
});
