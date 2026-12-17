import { afterEach, describe, expect, it, vi } from "vitest";

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { DomainEvent } from "@sephira/core";

import {
    InMemoryEventBus,
    createSephira
} from "../src/index.js";

import { defaultMigrations } from "@sephira/storage-sqlite";

describe("createSephira integration", () => {
    let directory: string | undefined;
    let sephira: ReturnType<typeof createSephira> | undefined;

    afterEach(async () => {
        await sephira?.stop();
        sephira = undefined;

        if (directory) {
            await rm(directory, {
                recursive: true,
                force: true
            });

            directory = undefined;
        }
    });

    it("creates and starts an application", async () => {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-factory-")
        );

        sephira = createSephira({
            databasePath: join(directory, "sephira.sqlite"),
            migrations: defaultMigrations
        });

        await sephira.start();

        const tasks = await sephira.application.tasks.list.execute();
        const projects = await sephira.application.projects.list.execute();

        expect(tasks).toHaveLength(0);
        expect(projects).toHaveLength(0);
        expect(sephira.application.eventBus).toBeInstanceOf(
            InMemoryEventBus
        );

        await sephira.stop();

        sephira = undefined;
    });

    it("uses the provided EventBus and dispatches Outbox events", async () => {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-custom-event-bus-")
        );

        const eventBus = new InMemoryEventBus();
        const receivedEvents: DomainEvent[] = [];

        eventBus.subscribe<DomainEvent>(
            "task.created",
            (event) => {
                receivedEvents.push(event);
            }
        );

        sephira = createSephira({
            databasePath: join(directory, "sephira.sqlite"),
            migrations: defaultMigrations,
            eventBus,
            outboxPollingIntervalMs: 10
        });

        await sephira.start();

        expect(sephira.application.eventBus).toBe(eventBus);

        const createdTask = await sephira.application.tasks.create.execute({
            title: "Test Sephira factory",
            description: "Verify custom EventBus integration"
        });

        await vi.waitFor(
            () => {
                expect(receivedEvents).toHaveLength(1);
            },
            {
                timeout: 1_000,
                interval: 10
            }
        );

        expect(receivedEvents[0]?.aggregateId).toBe(createdTask.id);
        expect(receivedEvents[0]?.eventType).toBe("task.created");
    });
});
