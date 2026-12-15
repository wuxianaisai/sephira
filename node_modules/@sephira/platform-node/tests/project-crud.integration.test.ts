
import { describe, it, expect, afterEach } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
    NotFoundError
} from "@sephira/core";

import {
    initialSchemaMigration
} from "@sephira/storage-sqlite";

import {
    NodeSqliteDatabaseManager,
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
            [initialSchemaMigration]
        );

        await manager.initialize();

        // Create
        const createProject = createProjectUseCase(manager);

        const created = await createProject.execute({
            title: "Learn TypeScript",
            description: "Study TypeScript and build projects"
        });

        expect(created.title).toBe("Learn TypeScript");
        expect(created.status).toBe("active");
        expect(created.id).toBeTruthy();

        // Get
        const getProject = createGetProjectUseCase(manager);

        const found = await getProject.execute({
            id: created.id
        });

        expect(found.id).toBe(created.id);
        expect(found.title).toBe("Learn TypeScript");

        // Update
        const updateProject = createUpdateProjectUseCase(manager);

        const updated = await updateProject.execute({
            id: created.id,
            title: "Master TypeScript",
            status: "on_hold" as never
        });

        expect(updated.title).toBe("Master TypeScript");

        // List
        const listProjects = createListProjectsUseCase(manager);

        const projects = await listProjects.execute();

        expect(projects).toHaveLength(1);
        expect(projects[0]?.title).toBe("Master TypeScript");

        // Delete
        const deleteProject = createDeleteProjectUseCase(manager);

        await deleteProject.execute({
            id: created.id
        });

        const remainingProjects = await listProjects.execute();

        expect(remainingProjects).toHaveLength(0);

        // Verify that the deleted project cannot be retrieved
        await expect(
            getProject.execute({ id: created.id })
        ).rejects.toBeInstanceOf(NotFoundError);
    });
});
