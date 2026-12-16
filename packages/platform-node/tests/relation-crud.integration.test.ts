import { describe, it, expect, afterEach } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { NotFoundError } from "@sephira/core";
import { defaultMigrations } from "@sephira/storage-sqlite";

import {
    NodeSqliteDatabaseManager,
    createTaskUseCase,
    createDeleteTaskUseCase,
    createRelationUseCase,
    createGetRelationUseCase,
    createListRelationsUseCase,
    createDeleteRelationUseCase
} from "../src/index.js";

describe("Relation CRUD integration", () => {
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

    it("completes the relation lifecycle using SQLite", async () => {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-relation-crud-")
        );

        const databasePath = join(directory, "sephira.sqlite");

        manager = new NodeSqliteDatabaseManager(
            databasePath,
            defaultMigrations
        );

        await manager.initialize();

        // Create two entities to relate.
        const createTask = createTaskUseCase(manager);

        const sourceTask = await createTask.execute({
            title: "Learn TypeScript"
        });

        const targetTask = await createTask.execute({
            title: "Build Sephira"
        });

        // Create relation.
        const createRelation = createRelationUseCase(manager);

        const created = await createRelation.execute({
            sourceId: sourceTask.id,
            targetId: targetTask.id,
            type: "depends_on"
        });

        expect(created.id).toBeTruthy();
        expect(created.sourceId).toBe(sourceTask.id);
        expect(created.targetId).toBe(targetTask.id);
        expect(created.type).toBe("depends_on");

        // Get relation.
        const getRelation = createGetRelationUseCase(manager);

        const found = await getRelation.execute({
            id: created.id
        });

        expect(found.id).toBe(created.id);
        expect(found.type).toBe("depends_on");

        // List relations.
        const listRelations = createListRelationsUseCase(manager);

        const allRelations = await listRelations.execute();

        expect(allRelations).toHaveLength(1);

        const sourceRelations = await listRelations.execute({
            sourceId: sourceTask.id
        });

        expect(sourceRelations).toHaveLength(1);
        expect(sourceRelations[0]?.id).toBe(created.id);

        const entityRelations = await listRelations.execute({
            entityId: targetTask.id
        });

        expect(entityRelations).toHaveLength(1);
        expect(entityRelations[0]?.id).toBe(created.id);

        const typedRelations = await listRelations.execute({
            type: "depends_on"
        });

        expect(typedRelations).toHaveLength(1);

        // Delete relation.
        const deleteRelation = createDeleteRelationUseCase(manager);

        await deleteRelation.execute({
            id: created.id
        });

        const remainingRelations = await listRelations.execute();

        expect(remainingRelations).toHaveLength(0);

        // Verify that the deleted relation cannot be retrieved.
        await expect(
            getRelation.execute({ id: created.id })
        ).rejects.toBeInstanceOf(NotFoundError);
    });


    it("applies combined filters through the Node platform", async () => {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-relation-filters-")
        );

        const databasePath = join(directory, "sephira.sqlite");

        manager = new NodeSqliteDatabaseManager(
            databasePath,
            defaultMigrations
        );

        await manager.initialize();

        const createTask = createTaskUseCase(manager);

        const sourceTask = await createTask.execute({
            title: "Source task"
        });

        const targetTask = await createTask.execute({
            title: "Target task"
        });

        const otherTask = await createTask.execute({
            title: "Other task"
        });

        const createRelation = createRelationUseCase(manager);

        const expectedRelation = await createRelation.execute({
            sourceId: sourceTask.id,
            targetId: targetTask.id,
            type: "depends_on"
        });

        await createRelation.execute({
            sourceId: sourceTask.id,
            targetId: otherTask.id,
            type: "blocks"
        });

        await createRelation.execute({
            sourceId: otherTask.id,
            targetId: targetTask.id,
            type: "depends_on"
        });

        const listRelations = createListRelationsUseCase(manager);

        const relations = await listRelations.execute({
            entityId: targetTask.id,
            sourceId: sourceTask.id,
            targetId: targetTask.id,
            type: "depends_on"
        });

        expect(relations).toHaveLength(1);
        expect(relations[0]?.id).toBe(expectedRelation.id);
    });


    it("preserves relations after restart and cascades entity deletion", async () => {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-relation-persistence-")
        );

        const databasePath = join(directory, "sephira.sqlite");

        // First application session.
        manager = new NodeSqliteDatabaseManager(
            databasePath,
            defaultMigrations
        );

        await manager.initialize();

        const sourceTask = await createTaskUseCase(manager).execute({
            title: "Source task"
        });

        const targetTask = await createTaskUseCase(manager).execute({
            title: "Target task"
        });

        const relation = await createRelationUseCase(manager).execute({
            sourceId: sourceTask.id,
            targetId: targetTask.id,
            type: "depends_on"
        });

        // Close the database.
        await manager.close();
        manager = undefined;

        // Second application session.
        manager = new NodeSqliteDatabaseManager(
            databasePath,
            defaultMigrations
        );

        await manager.initialize();

        // Verify that the relation survived restart.
        const getRelation = createGetRelationUseCase(manager);

        const restored = await getRelation.execute({
            id: relation.id
        });

        expect(restored.id).toBe(relation.id);
        expect(restored.sourceId).toBe(sourceTask.id);
        expect(restored.targetId).toBe(targetTask.id);

        // Delete the source entity.
        await createDeleteTaskUseCase(manager).execute({
            id: sourceTask.id
        });

        // SQLite should automatically delete the relation.
        const relations = await createListRelationsUseCase(manager).execute();

        expect(relations).toHaveLength(0);

        await expect(
            getRelation.execute({ id: relation.id })
        ).rejects.toBeInstanceOf(NotFoundError);
    });
});