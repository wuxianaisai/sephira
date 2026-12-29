import { afterEach, describe, expect, it } from "vitest";

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { SystemClock } from "@sephira/core";

import { defaultMigrations } from "@sephira/storage-sqlite";

import {
    NodeSqliteDatabaseManager,
    InMemoryEventBus,
    OutboxDispatcher,
    createSephiraApplication
} from "../src/index.js";

describe("Sephira application integration", () => {
    let manager: NodeSqliteDatabaseManager | undefined;
    let directory: string | undefined;

    afterEach(async () => {
        await manager?.close();
        manager = undefined;

        if (directory) {
            await rm(directory, {
                recursive: true,
                force: true
            });

            directory = undefined;
        }
    });

    it("exposes all use cases and shares one event bus", async () => {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-application-")
        );

        manager = new NodeSqliteDatabaseManager(
            join(directory, "sephira.sqlite"),
            [...defaultMigrations]
        );

        await manager.initialize();

        const eventBus = new InMemoryEventBus();
        const app = createSephiraApplication(manager, eventBus);

        // Verify application structure.

        expect(app.eventBus).toBe(eventBus);

        expect(Object.keys(app.tasks)).toHaveLength(6);
        expect(Object.keys(app.goals)).toHaveLength(5);
        expect(Object.keys(app.projects)).toHaveLength(5);
        expect(Object.keys(app.relations)).toHaveLength(4);

        for (const useCase of Object.values(app.tasks)) {
            expect(useCase.execute).toBeTypeOf("function");
        }

        for (const useCase of Object.values(app.projects)) {
            expect(useCase.execute).toBeTypeOf("function");
        }

        for (const useCase of Object.values(app.relations)) {
            expect(useCase.execute).toBeTypeOf("function");
        }

        // Subscribe to domain events.

        const receivedEvents: Array<{
            eventType: string;
            sourceId?: string;
            targetId?: string;
            type?: string;
        }> = [];

        const eventTypes = [
            "task.created",
            "task.updated",
            "task.deleted",
            "project.created",
            "project.updated",
            "project.deleted",
            "relation.created",
            "relation.deleted"
        ];

        for (const eventType of eventTypes) {
            eventBus.subscribe(eventType, (event) => {
                receivedEvents.push(event);
            });
        }

        // Create dispatcher.

        const dispatcher = new OutboxDispatcher(
            manager.outboxRepository,
            eventBus,
            new SystemClock()
        );

        // Task lifecycle.

        const task = await app.tasks.create.execute({
            title: "Build Sephira",
            description: "Create the application core"
        });

        const createTaskDispatchResult =
            await dispatcher.dispatchPending();

        expect(createTaskDispatchResult).toEqual({
            processed: 1,
            failed: 0
        });

        await app.tasks.update.execute({
            id: task.id,
            title: "Build Sephira Core",
            status: "in_progress"
        });

        const updateTaskDispatchResult =
            await dispatcher.dispatchPending();

        expect(updateTaskDispatchResult).toEqual({
            processed: 1,
            failed: 0
        });

        const foundTask = await app.tasks.get.execute({
            id: task.id
        });

        expect(foundTask.title).toBe("Build Sephira Core");

        const tasks = await app.tasks.list.execute();

        expect(tasks).toHaveLength(1);

        // Project lifecycle.

        const project = await app.projects.create.execute({
            title: "Sephira Development",
            description: "Main development project"
        });

        const createProjectDispatchResult =
            await dispatcher.dispatchPending();

        expect(createProjectDispatchResult).toEqual({
            processed: 1,
            failed: 0
        });

        await app.projects.update.execute({
            id: project.id,
            title: "Sephira",
            status: "active"
        });

        const updateProjectDispatchResult =
            await dispatcher.dispatchPending();

        expect(updateProjectDispatchResult).toEqual({
            processed: 1,
            failed: 0
        });

        const foundProject = await app.projects.get.execute({
            id: project.id
        });

        expect(foundProject.title).toBe("Sephira");

        const projects = await app.projects.list.execute();

        expect(projects).toHaveLength(1);

        // Relation lifecycle.

        const relation = await app.relations.create.execute({
            sourceId: task.id,
            targetId: project.id,
            type: "belongs_to"
        });

        const createRelationDispatchResult =
            await dispatcher.dispatchPending();

        expect(createRelationDispatchResult).toEqual({
            processed: 1,
            failed: 0
        });

        const foundRelation = await app.relations.get.execute({
            id: relation.id
        });

        expect(foundRelation.id).toBe(relation.id);

        const relations = await app.relations.list.execute();

        expect(relations).toHaveLength(1);

        await app.relations.delete.execute({
            id: relation.id
        });

        const deleteRelationDispatchResult =
            await dispatcher.dispatchPending();

        expect(deleteRelationDispatchResult).toEqual({
            processed: 1,
            failed: 0
        });

        expect(
            await app.relations.list.execute()
        ).toHaveLength(0);

        // Delete task.

        await app.tasks.delete.execute({
            id: task.id
        });

        const deleteTaskDispatchResult =
            await dispatcher.dispatchPending();

        expect(deleteTaskDispatchResult).toEqual({
            processed: 1,
            failed: 0
        });

        // Delete project.

        await app.projects.delete.execute({
            id: project.id
        });

        const deleteProjectDispatchResult =
            await dispatcher.dispatchPending();

        expect(deleteProjectDispatchResult).toEqual({
            processed: 1,
            failed: 0
        });

        // Verify event delivery order.

        expect(
            receivedEvents.map((event) => event.eventType)
        ).toEqual([
            "task.created",
            "task.updated",
            "project.created",
            "project.updated",
            "relation.created",
            "relation.deleted",
            "task.deleted",
            "project.deleted"
        ]);

        // Verify relation.created event data.

        const createdRelationEvent = receivedEvents.find(
            (event) => event.eventType === "relation.created"
        );

        expect(createdRelationEvent).toEqual(
            expect.objectContaining({
                sourceId: task.id,
                targetId: project.id,
                type: "belongs_to"
            })
        );

        // Verify relation.deleted event data.

        const deletedRelationEvent = receivedEvents.find(
            (event) => event.eventType === "relation.deleted"
        );

        expect(deletedRelationEvent).toEqual(
            expect.objectContaining({
                sourceId: task.id,
                targetId: project.id,
                type: "belongs_to"
            })
        );
    });
});
