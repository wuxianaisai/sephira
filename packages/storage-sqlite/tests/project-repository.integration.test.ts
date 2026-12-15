import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { SqliteDatabase } from "../src/database/sqlite-database.js";
import { createSqliteProjectRepository } from "../src/repositories/sqlite-project-repository.js";
import { initialSchemaMigration } from "../src/migrations/001-initial-schema.js";
import { MigrationRunner } from "../src/migrations/migration-runner.js";
import { Project } from "@sephira/core";
import type { EntityId } from "@sephira/core";

describe("SQLite Project Repository", () => {
    let database: SqliteDatabase;

    beforeEach(async () => {
        database = new SqliteDatabase();
        await database.initialize();

        new MigrationRunner(
            database.connection,
            [initialSchemaMigration]
        ).run();
    });

    afterEach(() => {
        database.close();
    });

    it("should save and restore a project", async () => {
        const repository = createSqliteProjectRepository(database.connection);

        const project = new Project({
            id: "01912345-6789-7abc-8def-0123456789ab" as EntityId,
            title: "Sephira",
            description: "Personal OS",
            createdAt: new Date("2026-01-01T10:00:00Z"),
            updatedAt: new Date("2026-01-01T10:00:00Z")
        });

        await repository.save(project);

        const restored = await repository.findById(project.id);

        expect(restored).toBeInstanceOf(Project);
        expect(restored?.title).toBe("Sephira");
    });

    it("should return only projects from a type-specific repository", async () => {
        const repository = createSqliteProjectRepository(database.connection);

        const project = new Project({
            id: "01912345-6789-7abc-8def-0123456789ab" as EntityId,
            title: "Sephira",
            createdAt: new Date(),
            updatedAt: new Date()
        });

        await repository.save(project);

        const tasks = await repository.findAll();

        expect(tasks).toHaveLength(1);
        expect(tasks[0]?.type).toBe("project");
    });
});