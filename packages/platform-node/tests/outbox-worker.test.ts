import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from "vitest";

import type { OutboxDispatcher } from "../src/events/outbox-dispatcher.js";
import { OutboxWorker } from "../src/events/outbox-worker.js";

describe("OutboxWorker", () => {
    let dispatcher: {
        dispatchPending: ReturnType<typeof vi.fn>;
    };

    let worker: OutboxWorker;

    beforeEach(() => {
        vi.useFakeTimers();

        dispatcher = {
            dispatchPending: vi.fn().mockResolvedValue({
                processed: 0,
                failed: 0
            })
        };

        worker = new OutboxWorker(
            dispatcher as unknown as OutboxDispatcher,
            { intervalMs: 5_000 }
        );
    });

    afterEach(async () => {
        await worker.stop();
        vi.useRealTimers();
    });

    it("should run the first dispatch immediately", async () => {
        worker.start();

        expect(dispatcher.dispatchPending).toHaveBeenCalledOnce();

        await vi.waitFor(() => {
            expect(dispatcher.dispatchPending).toHaveResolved();
        });
    });

    it("should schedule the next cycle after the current dispatch completes", async () => {
        let resolveDispatch!: () => void;

        dispatcher.dispatchPending.mockImplementationOnce(
            () => new Promise<void>((resolve) => {
                resolveDispatch = resolve;
            })
        );

        worker.start();

        expect(dispatcher.dispatchPending).toHaveBeenCalledOnce();

        await vi.advanceTimersByTimeAsync(10_000);

        expect(dispatcher.dispatchPending).toHaveBeenCalledOnce();

        resolveDispatch();

        await vi.waitFor(() => {
            expect(vi.getTimerCount()).toBe(1);
        });

        await vi.advanceTimersByTimeAsync(5_000);

        expect(dispatcher.dispatchPending).toHaveBeenCalledTimes(2);
    });

    it("should stop scheduling new cycles", async () => {
        worker.start();

        await vi.waitFor(() => {
            expect(vi.getTimerCount()).toBe(1);
        });

        await worker.stop();

        expect(worker.isRunning).toBe(false);
        expect(vi.getTimerCount()).toBe(0);

        await vi.advanceTimersByTimeAsync(10_000);

        expect(dispatcher.dispatchPending).toHaveBeenCalledOnce();
    });

    it("should wait for the current dispatch when stopping", async () => {
        let resolveDispatch!: () => void;

        dispatcher.dispatchPending.mockImplementationOnce(
            () => new Promise<void>((resolve) => {
                resolveDispatch = resolve;
            })
        );

        worker.start();

        let stopped = false;

        const stopPromise = worker.stop().then(() => {
            stopped = true;
        });

        await Promise.resolve();

        expect(stopped).toBe(false);

        resolveDispatch();

        await stopPromise;

        expect(stopped).toBe(true);
        expect(worker.isRunning).toBe(false);
    });

    it("should store dispatch errors", async () => {
        const error = new Error("Dispatch failed");

        dispatcher.dispatchPending.mockRejectedValueOnce(error);

        worker.start();

        await vi.waitFor(() => {
            expect(worker.lastDispatchError).toBe(error);
        });
    });

    it("should continue working after a dispatch error", async () => {
        dispatcher.dispatchPending
            .mockRejectedValueOnce(new Error("Temporary failure"))
            .mockResolvedValue({
                processed: 1,
                failed: 0
            });

        worker.start();

        await vi.waitFor(() => {
            expect(vi.getTimerCount()).toBe(1);
        });

        await vi.advanceTimersByTimeAsync(5_000);

        expect(dispatcher.dispatchPending).toHaveBeenCalledTimes(2);
        expect(worker.lastDispatchError).toBeNull();
    });

    it("should clear the previous error after a successful dispatch", async () => {
        dispatcher.dispatchPending
            .mockRejectedValueOnce(new Error("Temporary failure"))
            .mockResolvedValue({
                processed: 1,
                failed: 0
            });

        worker.start();

        await vi.waitFor(() => {
            expect(worker.lastDispatchError).not.toBeNull();
        });

        await vi.advanceTimersByTimeAsync(5_000);

        expect(worker.lastDispatchError).toBeNull();
    });

    it("should reject starting an already running worker", () => {
        worker.start();

        expect(() => worker.start()).toThrow(
            "Outbox worker is already running"
        );
    });

    it("should reject an invalid polling interval", () => {
        expect(() => new OutboxWorker(
            dispatcher as unknown as OutboxDispatcher,
            { intervalMs: 0 }
        )).toThrow(
            "Outbox worker intervalMs must be positive"
        );
    });

    it("should allow stopping multiple times", async () => {
        worker.start();

        await worker.stop();

        await expect(worker.stop()).resolves.toBeUndefined();

        expect(worker.isRunning).toBe(false);
    });
});
