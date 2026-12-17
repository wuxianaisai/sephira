import { afterEach, describe, expect, it, vi } from "vitest";

import {
    mkdtemp,
    mkdir,
    rm,
    unlink,
    writeFile
} from "node:fs/promises";

import { tmpdir } from "node:os";
import { join } from "node:path";

import {
    NodeSqliteDatabaseManager,
    SephiraApplicationLifecycle
} from "../src/index.js";

import { defaultMigrations } from "@sephira/storage-sqlite";

describe("SephiraApplicationLifecycle", () => {
    let directory: string | null = null;
    let lifecycle: SephiraApplicationLifecycle | null = null;

    afterEach(async () => {
        if (lifecycle) {
            await lifecycle.stop().catch(() => undefined);
            lifecycle = null;
        }

        if (directory) {
            await rm(directory, {
                recursive: true,
                force: true
            });

            directory = null;
        }
    });

    async function createLifecycle() {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-test-")
        );

        const databaseManager = new NodeSqliteDatabaseManager(
            join(directory, "sephira.sqlite"),
            defaultMigrations
        );

        lifecycle = new SephiraApplicationLifecycle(
            databaseManager
        );

        return lifecycle;
    }


    it("should start and stop the application", async () => {
        const app = await createLifecycle();

        await app.start();

        expect(app.application).toBeDefined();
        expect(app.application.tasks).toBeDefined();
        expect(app.application.projects).toBeDefined();
        expect(app.application.relations).toBeDefined();

        await app.stop();

        expect(() => app.application).toThrow(
            "Application has not been started"
        );
    });

    it("should restart application after stopping", async () => {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-lifecycle-restart-")
        );

        const manager = new NodeSqliteDatabaseManager(
            join(directory, "sephira.sqlite"),
            defaultMigrations
        );

        lifecycle = new SephiraApplicationLifecycle(manager);

        await lifecycle.start();

        const firstApplication = lifecycle.application;

        await lifecycle.stop();

        await expect(
            Promise.resolve().then(() => lifecycle!.application)
        ).rejects.toThrow("Application has not been started");

        await lifecycle.start();

        const secondApplication = lifecycle.application;

        expect(secondApplication).not.toBe(firstApplication);

        expect(
            secondApplication.tasks.list.execute()
        ).toBeDefined();
    });

    it("should allow retry after failed initialization", async () => {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-lifecycle-retry-")
        );

        class UnstableDatabaseManager extends NodeSqliteDatabaseManager {
            private shouldFail = true;

            override async initialize(): Promise<void> {
                if (this.shouldFail) {
                    this.shouldFail = false;
                    throw new Error("Initialization failed");
                }

                await super.initialize();
            }
        }

        const manager = new UnstableDatabaseManager(
            join(directory, "sephira.sqlite"),
            defaultMigrations
        );

        lifecycle = new SephiraApplicationLifecycle(manager);

        await expect(
            lifecycle.start()
        ).rejects.toThrow("Initialization failed");

        expect(
            () => lifecycle!.application
        ).toThrow("Application has not been started");

        await expect(
            lifecycle.start()
        ).resolves.toBeUndefined();

        expect(lifecycle.application).toBeDefined();

        await lifecycle.stop();
    });

    it("should reject start while application is stopping", async () => {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-lifecycle-stopping-")
        );

        let releaseClose!: () => void;

        const closeGate = new Promise<void>((resolve) => {
            releaseClose = resolve;
        });

        class ControlledDatabaseManager extends NodeSqliteDatabaseManager {
            override async close(): Promise<void> {
                await closeGate;
                await super.close();
            }
        }

        const manager = new ControlledDatabaseManager(
            join(directory, "sephira.sqlite"),
            defaultMigrations
        );

        lifecycle = new SephiraApplicationLifecycle(manager);

        await lifecycle.start();

        const stopping = lifecycle.stop();

        await expect(
            lifecycle.start()
        ).rejects.toThrow("Application is shutting down");

        releaseClose();

        await stopping;
    });

    it("should handle concurrent stop calls", async () => {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-lifecycle-concurrent-stop-")
        );

        const manager = new NodeSqliteDatabaseManager(
            join(directory, "sephira.sqlite"),
            defaultMigrations
        );

        const closeSpy = vi.spyOn(manager, "close");

        lifecycle = new SephiraApplicationLifecycle(manager);

        await lifecycle.start();

        await Promise.all([
            lifecycle.stop(),
            lifecycle.stop()
        ]);

        expect(closeSpy).toHaveBeenCalledTimes(1);
    });

    it("should allow restarting after initialization failure", async () => {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-test-")
        );

        const databasePath = join(
            directory,
            "sephira.sqlite"
        );

        await writeFile(
            databasePath,
            "invalid sqlite database"
        );

        const databaseManager = new NodeSqliteDatabaseManager(
            databasePath,
            defaultMigrations
        );

        lifecycle = new SephiraApplicationLifecycle(
            databaseManager
        );

        await expect(
            lifecycle.start()
        ).rejects.toThrow();

        expect(() => lifecycle!.application).toThrow(
            "Application has not been started"
        );

        await unlink(databasePath);

        await lifecycle.start();

        expect(lifecycle.application).toBeDefined();

        await lifecycle.stop();
    });


    it("should allow restarting after stopping", async () => {
        const app = await createLifecycle();

        await app.start();

        const firstApplication = app.application;

        await app.stop();

        await app.start();

        expect(app.application).toBeDefined();
        expect(app.application).not.toBe(firstApplication);

        await app.stop();
    });

    it("should stop after an ongoing initialization completes", async () => {
        const app = await createLifecycle();

        const starting = app.start();
        const stopping = app.stop();

        await Promise.all([
            starting,
            stopping
        ]);

        expect(() => app.application).toThrow(
            "Application has not been started"
        );

        await app.start();

        expect(app.application).toBeDefined();

        await app.stop();
    });

    it("should clear application state when stopping fails", async () => {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-test-")
        );

        const databasePath = join(
            directory,
            "sephira.sqlite"
        );

        const databaseManager = new NodeSqliteDatabaseManager(
            databasePath,
            defaultMigrations
        );

        lifecycle = new SephiraApplicationLifecycle(
            databaseManager
        );

        await lifecycle.start();

        await unlink(databasePath);
        await mkdir(databasePath);

        await expect(
            lifecycle.stop()
        ).rejects.toThrow();

        expect(() => lifecycle!.application).toThrow(
            "Application has not been started"
        );

        await expect(
            lifecycle.stop()
        ).resolves.toBeUndefined();
    });

    it("should handle concurrent start calls", async () => {
        const app = await createLifecycle();

        await Promise.all([
            app.start(),
            app.start()
        ]);

        expect(app.application).toBeDefined();

        await app.stop();
    });

    it("should reject starting an already started application", async () => {
        const app = await createLifecycle();

        await app.start();

        await expect(
            app.start()
        ).rejects.toThrow("Application is already started");

        await app.stop();
    });

    it("should handle concurrent stop calls", async () => {
        const app = await createLifecycle();

        await app.start();

        await Promise.all([
            app.stop(),
            app.stop()
        ]);

        expect(() => app.application).toThrow(
            "Application has not been started"
        );
    });

    it("should allow stopping an application that was never started", async () => {
        const app = await createLifecycle();

        await expect(
            app.stop()
        ).resolves.toBeUndefined();
    });
});
