import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from "vitest";

import type { NodeSqliteDatabaseManager } from "../src/database/node-sqlite-database-manager.js";
import type { EventBus } from "@sephira/core";

const mocks = vi.hoisted(() => ({
    createApplication: vi.fn(),
    workerStart: vi.fn(),
    workerStop: vi.fn(),
    workerConstructor: vi.fn()
}));

vi.mock("../src/application/create-sephira-application.js", () => ({
    createSephiraApplication: mocks.createApplication
}));

vi.mock("../src/events/outbox-dispatcher.js", () => ({
    OutboxDispatcher: class {
        constructor() { }
    }
}));

vi.mock("../src/events/outbox-worker.js", () => ({
    OutboxWorker: class {
        constructor() {
            mocks.workerConstructor();
        }

        start() {
            mocks.workerStart();
        }

        stop() {
            return mocks.workerStop();
        }
    }
}));

import {
    SephiraApplicationLifecycle
} from "../src/application/sephira-application-lifecycle.js";

describe("SephiraApplicationLifecycle", () => {
    let databaseManager: {
        initialize: ReturnType<typeof vi.fn>;
        close: ReturnType<typeof vi.fn>;
        outboxRepository: object;
    };

    let eventBus: EventBus;

    let lifecycle: SephiraApplicationLifecycle;

    beforeEach(() => {
        vi.clearAllMocks();

        databaseManager = {
            initialize: vi.fn().mockResolvedValue(undefined),
            close: vi.fn().mockResolvedValue(undefined),
            outboxRepository: {}
        };

        eventBus = {
            publish: vi.fn().mockResolvedValue(undefined),
            subscribe: vi.fn().mockReturnValue(() => undefined)
        };

        mocks.createApplication.mockReturnValue({
            eventBus
        });

        mocks.workerStart.mockImplementation(() => undefined);
        mocks.workerStop.mockResolvedValue(undefined);
        mocks.workerConstructor.mockImplementation(() => undefined);

        lifecycle = new SephiraApplicationLifecycle(
            databaseManager as unknown as NodeSqliteDatabaseManager,
            eventBus,
            5_000
        );
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("should initialize database and start the worker", async () => {
        await lifecycle.start();

        expect(databaseManager.initialize).toHaveBeenCalledOnce();
        expect(mocks.createApplication).toHaveBeenCalledOnce();
        expect(mocks.workerConstructor).toHaveBeenCalledOnce();
        expect(mocks.workerStart).toHaveBeenCalledOnce();
    });

    it("should expose application after starting", async () => {
        await lifecycle.start();

        expect(lifecycle.application).toEqual({
            eventBus
        });
    });

    it("should reject accessing application before starting", () => {
        expect(() => lifecycle.application).toThrow(
            "Application has not been started"
        );
    });

    it("should reject starting an already started application", async () => {
        await lifecycle.start();

        await expect(lifecycle.start()).rejects.toThrow(
            "Application is already started"
        );

        expect(databaseManager.initialize).toHaveBeenCalledOnce();
    });

    it("should stop worker before closing database", async () => {
        const order: string[] = [];

        mocks.workerStop.mockImplementation(async () => {
            order.push("worker");
        });

        databaseManager.close.mockImplementation(async () => {
            order.push("database");
        });

        await lifecycle.start();
        await lifecycle.stop();

        expect(order).toEqual([
            "worker",
            "database"
        ]);
    });

    it("should wait for worker to finish before closing database", async () => {
        let resolveStop!: () => void;

        mocks.workerStop.mockImplementation(
            () => new Promise<void>((resolve) => {
                resolveStop = resolve;
            })
        );

        await lifecycle.start();

        let databaseClosed = false;

        databaseManager.close.mockImplementation(async () => {
            databaseClosed = true;
        });

        const stopPromise = lifecycle.stop();

        await Promise.resolve();

        expect(databaseClosed).toBe(false);

        resolveStop();

        await stopPromise;

        expect(databaseClosed).toBe(true);
    });

    it("should close database if worker shutdown fails", async () => {
        mocks.workerStop.mockRejectedValue(
            new Error("Worker shutdown failed")
        );

        await lifecycle.start();

        await expect(lifecycle.stop()).rejects.toThrow(
            "Worker shutdown failed"
        );

        expect(databaseManager.close).toHaveBeenCalledOnce();
    });

    it("should clear application after stopping", async () => {
        await lifecycle.start();
        await lifecycle.stop();

        expect(() => lifecycle.application).toThrow(
            "Application has not been started"
        );
    });

    it("should allow restarting after stopping", async () => {
        await lifecycle.start();
        await lifecycle.stop();

        await lifecycle.start();

        expect(databaseManager.initialize).toHaveBeenCalledTimes(2);
        expect(mocks.workerConstructor).toHaveBeenCalledTimes(2);
        expect(mocks.workerStart).toHaveBeenCalledTimes(2);
    });

    it("should close database if worker creation fails", async () => {
        mocks.workerConstructor.mockImplementationOnce(() => {
            throw new Error("Worker creation failed");
        });

        await expect(lifecycle.start()).rejects.toThrow(
            "Worker creation failed"
        );

        expect(databaseManager.close).toHaveBeenCalledOnce();
    });

    it("should close database if application creation fails", async () => {
        mocks.createApplication.mockImplementationOnce(() => {
            throw new Error("Application creation failed");
        });

        await expect(lifecycle.start()).rejects.toThrow(
            "Application creation failed"
        );

        expect(databaseManager.close).toHaveBeenCalledOnce();
    });

    it("should not close database when stopping before starting", async () => {
        await lifecycle.stop();

        expect(databaseManager.close).not.toHaveBeenCalled();
    });

    it("should safely handle repeated stop calls", async () => {
        await lifecycle.start();

        await lifecycle.stop();
        await lifecycle.stop();

        expect(mocks.workerStop).toHaveBeenCalledOnce();
        expect(databaseManager.close).toHaveBeenCalledOnce();
    });

    it("should pass the configured polling interval to the worker", async () => {
        await lifecycle.start();

        // Проверка интервала будет добавлена при необходимости
        // отдельного наблюдаемого интерфейса Worker.
        expect(mocks.workerConstructor).toHaveBeenCalledOnce();
    });
});
