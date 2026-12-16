import { describe, it, expect, vi } from "vitest";

import {
    TaskCreatedEvent,
    toEntityId
} from "@sephira/core";

import { InMemoryEventBus } from "../src/events/in-memory-event-bus.js";

describe("InMemoryEventBus", () => {
    function createEvent(): TaskCreatedEvent {
        return new TaskCreatedEvent({
            eventId: "event-001",
            aggregateId: toEntityId("task-001"),
            occurredAt: new Date("2026-01-01T10:00:00.000Z"),
            title: "Build Sephira"
        });
    }

    it("publishes events to subscribers", async () => {
        const bus = new InMemoryEventBus();
        const handler = vi.fn();

        bus.subscribe<TaskCreatedEvent>(
            "task.created",
            handler
        );

        await bus.publish(createEvent());

        expect(handler).toHaveBeenCalledOnce();
        expect(handler).toHaveBeenCalledWith(
            expect.objectContaining({
                eventType: "task.created",
                title: "Build Sephira"
            })
        );
    });

    it("notifies multiple subscribers", async () => {
        const bus = new InMemoryEventBus();

        const firstHandler = vi.fn();
        const secondHandler = vi.fn();

        bus.subscribe("task.created", firstHandler);
        bus.subscribe("task.created", secondHandler);

        await bus.publish(createEvent());

        expect(firstHandler).toHaveBeenCalledOnce();
        expect(secondHandler).toHaveBeenCalledOnce();
    });

    it("does not notify subscribers of another event type", async () => {
        const bus = new InMemoryEventBus();
        const handler = vi.fn();

        bus.subscribe("project.created", handler);

        await bus.publish(createEvent());

        expect(handler).not.toHaveBeenCalled();
    });

    it("stops notifying after unsubscribe", async () => {
        const bus = new InMemoryEventBus();
        const handler = vi.fn();

        const unsubscribe = bus.subscribe(
            "task.created",
            handler
        );

        unsubscribe();

        await bus.publish(createEvent());

        expect(handler).not.toHaveBeenCalled();
    });

    it("supports asynchronous handlers", async () => {
        const bus = new InMemoryEventBus();
        const handler = vi.fn(async () => {
            await Promise.resolve();
        });

        bus.subscribe("task.created", handler);

        await expect(
            bus.publish(createEvent())
        ).resolves.toBeUndefined();

        expect(handler).toHaveBeenCalledOnce();
    });

    it("runs all subscribers and aggregates handler errors", async () => {
        const bus = new InMemoryEventBus();

        const firstError = new Error("First handler failed");
        const secondError = new Error("Second handler failed");

        const firstHandler = vi.fn(async () => {
            throw firstError;
        });

        const secondHandler = vi.fn(async () => {
            throw secondError;
        });

        const thirdHandler = vi.fn();

        bus.subscribe("task.created", firstHandler);
        bus.subscribe("task.created", secondHandler);
        bus.subscribe("task.created", thirdHandler);

        await expect(
            bus.publish(createEvent())
        ).rejects.toMatchObject({
            message: expect.stringContaining(
                'task.created'
            ),
            errors: [firstError, secondError]
        });

        expect(firstHandler).toHaveBeenCalledOnce();
        expect(secondHandler).toHaveBeenCalledOnce();
        expect(thirdHandler).toHaveBeenCalledOnce();
    });
});
