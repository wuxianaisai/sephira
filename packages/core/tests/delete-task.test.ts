import { describe, expect, it, vi } from "vitest";

import { DeleteTask } from "../src/application/use-cases/delete-task.js";

import type { Repository } from "../src/application/ports/repository.js";
import type { UnitOfWork } from "../src/application/ports/unit-of-work.js";
import type { OutboxRepository } from "../src/application/ports/outbox-repository.js";
import type { SerializedDomainEvent } from "../src/domain/events/serialized-domain-event.js";

import { Task } from "../src/domain/entities/task.js";
import type { Clock } from "../src/shared/clock.js";

import {
    toEntityId,
    type IdGenerator
} from "../src/shared/identity.js";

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

        const enqueue = vi.fn(
            async (_event: SerializedDomainEvent): Promise<void> => {}
        );

        const outboxRepository = {
            enqueue,
            findPending: vi.fn(async () => []),
            markAsProcessed: vi.fn(async () => {}),
            recordFailure: vi.fn(async () => {})
        } satisfies OutboxRepository;

        const idGenerator: IdGenerator = {
            generate: vi.fn(() => toEntityId("event-1"))
        };

        const useCase = new DeleteTask(
            repository,
            unitOfWork,
            clock,
            idGenerator,
            outboxRepository
        );

        return {
            repository,
            unitOfWork,
            useCase,
            task,
            enqueue,
            outboxRepository,
            idGenerator
        };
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

    it("enqueues TaskDeletedEvent after successful deletion", async () => {
        const {
            repository,
            useCase,
            task,
            enqueue
        } = setup();

        await useCase.execute({ id: task.id });

        expect(await repository.findById(task.id)).toBeNull();
        expect(enqueue).toHaveBeenCalledOnce();

        const event = enqueue.mock.calls[0]![0];

        expect(event.eventType).toBe("task.deleted");
        expect(event.eventId).toBe("event-1");
        expect(event.aggregateId).toBe(task.id);
        expect(event.occurredAt).toBe(fixedDate.toISOString());

        expect(event.payload).toEqual({
            title: "Task to delete"
        });
    });

    it("does not enqueue an event when deletion fails", async () => {
        const {
            repository,
            useCase,
            task,
            enqueue
        } = setup();

        vi.spyOn(repository, "delete").mockRejectedValue(
            new Error("Database error")
        );

        await expect(
            useCase.execute({ id: task.id })
        ).rejects.toThrow("Database error");

        expect(enqueue).not.toHaveBeenCalled();
        expect(await repository.findById(task.id)).toBe(task);
    });

    it("does not enqueue an event when the task does not exist", async () => {
        const { useCase, enqueue, repository } = setup();

        await expect(
            useCase.execute({
                id: toEntityId("missing-task")
            })
        ).rejects.toThrow("Task not found");

        expect(enqueue).not.toHaveBeenCalled();
        expect(repository.items.size).toBe(1);
    });

    it("requires an IdGenerator when OutboxRepository is configured", async () => {
        const {
            repository,
            unitOfWork,
            task,
            outboxRepository
        } = setup();

        const useCase = new DeleteTask(
            repository,
            unitOfWork,
            createClock(),
            undefined,
            outboxRepository
        );

        await expect(
            useCase.execute({ id: task.id })
        ).rejects.toThrow(
            "IdGenerator is required when OutboxRepository is configured"
        );

        expect(unitOfWork.executeCount).toBe(0);
        expect(await repository.findById(task.id)).toBe(task);
    });
});
