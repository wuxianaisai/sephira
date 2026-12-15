import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { SqliteDatabase } from "../src/database/sqlite-database.js";
import { MigrationRunner } from "../src/migrations/migration-runner.js";
import { initialSchemaMigration } from "../src/migrations/001-initial-schema.js";
import { NodeFileStore } from "../../platform-node/src/file-storage/node-file-store.js";

describe("Database persistence", () => {
    let database: SqliteDatabase;
    let directory: string;
    let fileStore: NodeFileStore;

    beforeEach(async () => {
        directory = await mkdtemp(join(tmpdir(), "sephira-test-"));
        fileStore = new NodeFileStore(join(directory, "sephira.sqlite"));

        database = new SqliteDatabase();
        await database.initialize();
    });

    afterEach(async () => {
        database.close();
        await rm(directory, { recursive: true, force: true });
    });

    it("should preserve data after closing and reopening the database", async () => {
        const migrationRunner = new MigrationRunner(
            database.connection,
            [initialSchemaMigration]
        );

        migrationRunner.run();

        database.connection.run(
            `INSERT INTO entities (
        id, type, data, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?)`,
            [
                "test-entity-1",
                "task",
                JSON.stringify({ title: "Learn SQLite" }),
                "2026-12-15T10:00:00.000Z",
                "2026-12-15T10:00:00.000Z"
            ]
        );

        await fileStore.save(database.export());

        database.close();

        const savedData = await fileStore.load();

        expect(savedData).not.toBeNull();

        if (!savedData) {
            throw new Error("Database file was not saved");
        }

        await database.initialize(savedData);

        const result = database.connection.exec(
            "SELECT id, type, data FROM entities"
        );

        expect(result).toHaveLength(1);
        expect(result[0]?.values).toEqual([
            [
                "test-entity-1",
                "task",
                JSON.stringify({ title: "Learn SQLite" })
            ]
        ]);
    });

    it("should return null when the database file does not exist", async () => {
        const data = await fileStore.load();

        expect(data).toBeNull();
    });
});
