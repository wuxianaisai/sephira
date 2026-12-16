import { describe, expect, it, vi } from "vitest";

import { DeleteTask } from "../src/application/use-cases/delete-task.js";

import type { Repository } from "../src/application/ports/repository.js";
import type { UnitOfWork } from "../src/application/ports/unit-of-work.js";
import type { EventBus } from "../src/application/ports/event-bus.js";
import type { Clock } from "../src/shared/clock.js";

import { Task } from "../src/domain/entities/task.js";
import { TaskDeletedEvent } from "../src/domain/events/task-deleted.event.js";

import {
    toEntityId,
    type IdGenerator
} from "../src/shared/identity.js";

import type { DomainEvent } from "../src/domain/events/domain-event.js";

class InMemoryTaskRepository implements Repository<Task> {
    readonly items = new Map<string, Task>();

    async findById(id: string): Promise<Task | null> {
        return this.items.get(id) ?? null;
    }

    async findAll(): Promise<Task[]> {
        return [...this.items.values()];
    }

    async save(task: Task): Promise<void> {
        this.items.set(task.id, task);
    }

    async delete(id: string): Promise<void> {
        this.items.delete(id);
    }

    async exists(id: string): Promise<boolean> {
        return this.items.has(id);
    }
}

class TestUnitOfWork implements UnitOfWork {
    executeCount = 0;

    async execute<T>(operation: () => Promise<T>): Promise<T> {
        this.executeCount++;
        return operation();
    }
}

describe("DeleteTask", () => {
    const fixedDate = new Date("2026-12-16T10:00:00.000Z");

    function createClock(): Clock {
        return {
            now: () => new Date(fixedDate)
        };
    }

    function setup() {
        const repository = new InMemoryTaskRepository();
        const unitOfWork = new TestUnitOfWork();
        const clock = createClock();

        const task = new Task({
            id: toEntityId("task-1"),
            title: "Task to delete",
            createdAt: new Date("2026-12-15T10:00:00.000Z"),
            updatedAt: new Date("2026-12-15T10:00:00.000Z")
        });

        repository.items.set(task.id, task);

        const useCase = new DeleteTask(
            repository,
            unitOfWork,
            clock
        );

        return { repository, unitOfWork, useCase, task };
    }

    it("deletes an existing task", async () => {
        const { repository, useCase, task } = setup();

        await useCase.execute({ id: task.id });

        expect(await repository.findById(task.id)).toBeNull();
        expect(await repository.exists(task.id)).toBe(false);
    });

    it("executes deletion inside a unit of work", async () => {
        const { useCase, unitOfWork, task } = setup();

        await useCase.execute({ id: task.id });

        expect(unitOfWork.executeCount).toBe(1);
    });

    it("throws when the task does not exist", async () => {
        const { useCase, repository } = setup();

        await expect(
            useCase.execute({
                id: toEntityId("missing-task")
            })
        ).rejects.toThrow("Task not found");

        expect(repository.items.size).toBe(1);
    });

    it("does not delete a task when repository deletion fails", async () => {
        const { repository, useCase, task } = setup();

        vi.spyOn(repository, "delete").mockRejectedValue(
            new Error("Database error")
        );

        await expect(
            useCase.execute({ id: task.id })
        ).rejects.toThrow("Database error");

        expect(await repository.findById(task.id)).toBe(task);
    });

    it("publishes TaskDeletedEvent after successful deletion", async () => {
        const repository = new InMemoryTaskRepository();
        const unitOfWork = new TestUnitOfWork();
        const clock = createClock();

        const task = new Task({
            id: toEntityId("task-2"),
            title: "Task to delete",
            createdAt: new Date("2026-12-15T10:00:00.000Z"),
            updatedAt: new Date("2026-12-15T10:00:00.000Z")
        });

        repository.items.set(task.id, task);

        const publishedEvents: DomainEvent[] = [];

        const eventBus: EventBus = {
            publish: vi.fn(async (event: DomainEvent) => {
                publishedEvents.push(event);
            }),
            subscribe: vi.fn(() => () => { })
        };

        const idGenerator: IdGenerator = {
            generate: vi.fn(() => toEntityId("event-1"))
        };

        const useCase = new DeleteTask(
            repository,
            unitOfWork,
            clock,
            idGenerator,
            eventBus
        );

        await useCase.execute({ id: task.id });

        expect(await repository.findById(task.id)).toBeNull();
        expect(eventBus.publish).toHaveBeenCalledTimes(1);

        const event = publishedEvents[0]!;

        expect(event).toBeInstanceOf(TaskDeletedEvent);
        expect(event.eventType).toBe("task.deleted");
        expect(event.eventId).toBe("event-1");
        expect(event.aggregateId).toBe(task.id);
        expect(event.occurredAt).toEqual(fixedDate);

        expect((event as TaskDeletedEvent).title).toBe("Task to delete");
    });

    it("does not publish an event when deletion fails", async () => {
        const repository = new InMemoryTaskRepository();
        const unitOfWork = new TestUnitOfWork();
        const clock = createClock();

        const task = new Task({
            id: toEntityId("task-3"),
            title: "Task to delete",
            createdAt: new Date("2026-12-15T10:00:00.000Z"),
            updatedAt: new Date("2026-12-15T10:00:00.000Z")
        });

        repository.items.set(task.id, task);

        vi.spyOn(repository, "delete").mockRejectedValue(
            new Error("Database error")
        );

        const eventBus: EventBus = {
            publish: vi.fn(async (_event: DomainEvent) => { }),
            subscribe: vi.fn(() => () => { })
        };

        const idGenerator: IdGenerator = {
            generate: vi.fn(() => toEntityId("event-2"))
        };

        const useCase = new DeleteTask(
            repository,
            unitOfWork,
            clock,
            idGenerator,
            eventBus
        );

        await expect(
            useCase.execute({ id: task.id })
        ).rejects.toThrow("Database error");

        expect(eventBus.publish).not.toHaveBeenCalled();
        expect(await repository.findById(task.id)).toBe(task);
    });

    it("does not publish an event when the task does not exist", async () => {
        const repository = new InMemoryTaskRepository();
        const unitOfWork = new TestUnitOfWork();
        const clock = createClock();

        const eventBus: EventBus = {
            publish: vi.fn(async (_event: DomainEvent) => { }),
            subscribe: vi.fn(() => () => { })
        };

        const idGenerator: IdGenerator = {
            generate: vi.fn(() => toEntityId("event-3"))
        };

        const useCase = new DeleteTask(
            repository,
            unitOfWork,
            clock,
            idGenerator,
            eventBus
        );

        await expect(
            useCase.execute({
                id: toEntityId("missing-task")
            })
        ).rejects.toThrow("Task not found");

        expect(eventBus.publish).not.toHaveBeenCalled();
    });

    it("requires an IdGenerator before starting the transaction when EventBus is configured", async () => {
        const { repository, unitOfWork, task } = setup();

        const eventBus: EventBus = {
            publish: vi.fn(async (_event: DomainEvent) => { }),
            subscribe: vi.fn(() => () => { })
        };

        const useCase = new DeleteTask(
            repository,
            unitOfWork,
            createClock(),
            undefined,
            eventBus
        );

        await expect(
            useCase.execute({ id: task.id })
        ).rejects.toThrow(
            "IdGenerator is required when EventBus is provided"
        );

        expect(unitOfWork.executeCount).toBe(0);
        expect(await repository.findById(task.id)).toBe(task);
    });
});
