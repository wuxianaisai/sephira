import { describe, expect, it, vi } from "vitest";

import { UpdateTask } from "../src/application/use-cases/update-task.js";

import type { Repository } from "../src/application/ports/repository.js";
import type { UnitOfWork } from "../src/application/ports/unit-of-work.js";
import type { OutboxRepository } from "../src/application/ports/outbox-repository.js";

import type { SerializedDomainEvent } from "../src/domain/events/serialized-domain-event.js";

import { Task } from "../src/domain/entities/task.js";

import { FixedClock } from "../src/shared/clock.js";
import { toEntityId, type IdGenerator } from "../src/shared/identity.js";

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

describe("UpdateTask", () => {
    const now = new Date("2026-12-15T10:00:00.000Z");
    const updatedAt = new Date("2026-12-15T11:00:00.000Z");

    function createOutboxRepository() {
        const enqueue = vi.fn(
            async (_event: SerializedDomainEvent): Promise<void> => { }
        );

        const outboxRepository = {
            enqueue,
            findPending: vi.fn(async () => []),
            markAsProcessed: vi.fn(async () => { }),
            recordFailure: vi.fn(async () => { })
        } satisfies OutboxRepository;

        return {
            outboxRepository,
            enqueue
        };
    }

    function setup() {
        const repository = new InMemoryTaskRepository();
        const unitOfWork = new TestUnitOfWork();
        const clock = new FixedClock(updatedAt);

        const task = new Task({
            id: toEntityId("task-1"),
            title: "Original task",
            description: "Original description",
            createdAt: now,
            updatedAt: now
        });

        repository.items.set(task.id, task);

        const useCase = new UpdateTask(
            repository,
            unitOfWork,
            clock
        );

        return { repository, unitOfWork, useCase, task };
    }

    it("updates the task title", async () => {
        const { repository, useCase, task } = setup();

        const result = await useCase.execute({
            id: task.id,
            title: "Updated task"
        });

        expect(result.title).toBe("Updated task");
        expect(result.description).toBe(task.description);
        expect(result.updatedAt).toEqual(updatedAt);
        expect(task.title).toBe("Original task");
        expect(await repository.findById(task.id)).toBe(result);
    });

    it("updates the task description", async () => {
        const { useCase, task } = setup();

        const result = await useCase.execute({
            id: task.id,
            description: "Updated description"
        });

        expect(result.description).toBe("Updated description");
        expect(result.title).toBe(task.title);
    });

    it("updates the task status", async () => {
        const { useCase, task } = setup();

        const result = await useCase.execute({
            id: task.id,
            status: "in_progress"
        });

        expect(result.status).toBe("in_progress");
        expect(task.status).toBe("todo");
    });

    it("updates the task priority", async () => {
        const { useCase, task } = setup();

        const result = await useCase.execute({
            id: task.id,
            priority: "urgent"
        });

        expect(result.priority).toBe("urgent");
        expect(task.priority).toBe("medium");
    });

    it("updates the task due date", async () => {
        const { useCase, task } = setup();

        const result = await useCase.execute({
            id: task.id,
            dueDate: "2026-12-25"
        });

        expect(result.dueDate).toBe("2026-12-25");
        expect(task.dueDate).toBeNull();
    });

    it("clears the task due date", async () => {
        const { useCase, task } = setup();

        const taskWithDueDate = await useCase.execute({
            id: task.id,
            dueDate: "2026-12-25"
        });

        const result = await useCase.execute({
            id: taskWithDueDate.id,
            dueDate: null
        });

        expect(result.dueDate).toBeNull();
    });

    it("updates the estimated duration", async () => {
        const { useCase, task } = setup();

        const result = await useCase.execute({
            id: task.id,
            estimatedDurationSeconds: 14400
        });

        expect(result.estimatedDurationSeconds).toBe(14400);
    });

    it("clears the estimated duration", async () => {
        const { useCase, task } = setup();

        const taskWithEstimate = await useCase.execute({
            id: task.id,
            estimatedDurationSeconds: 14400
        });

        const result = await useCase.execute({
            id: taskWithEstimate.id,
            estimatedDurationSeconds: null
        });

        expect(result.estimatedDurationSeconds).toBeNull();
    });

    it("updates multiple fields at once", async () => {
        const { useCase, task } = setup();

        const result = await useCase.execute({
            id: task.id,
            title: "New title",
            description: "New description",
            status: "completed",
            priority: "high",
            dueDate: "2026-12-25",
            estimatedDurationSeconds: 7200
        });

        expect(result.title).toBe("New title");
        expect(result.description).toBe("New description");
        expect(result.status).toBe("completed");
        expect(result.priority).toBe("high");
        expect(result.dueDate).toBe("2026-12-25");
        expect(result.estimatedDurationSeconds).toBe(7200);
    });

    it("throws when the task does not exist", async () => {
        const { useCase } = setup();

        await expect(
            useCase.execute({
                id: toEntityId("missing-task"),
                title: "New title"
            })
        ).rejects.toThrow("Task not found");
    });

    it("rejects an update without fields", async () => {
        const { useCase, task, unitOfWork } = setup();

        await expect(
            useCase.execute({ id: task.id })
        ).rejects.toThrow("At least one field must be provided");

        expect(unitOfWork.executeCount).toBe(0);
    });

    it("does not replace the original task when saving fails", async () => {
        const { repository, useCase, task } = setup();

        vi.spyOn(repository, "save").mockRejectedValue(
            new Error("Database error")
        );

        await expect(
            useCase.execute({
                id: task.id,
                title: "Updated title"
            })
        ).rejects.toThrow("Database error");

        expect(await repository.findById(task.id)).toBe(task);
        expect(task.title).toBe("Original task");
    });

    it("enqueues TaskUpdatedEvent after successful update", async () => {
        const {
            repository,
            unitOfWork,
            task
        } = setup();

        const { outboxRepository, enqueue } =
            createOutboxRepository();

        const idGenerator: IdGenerator = {
            generate: vi.fn(() => toEntityId("event-1"))
        };

        const useCase = new UpdateTask(
            repository,
            unitOfWork,
            new FixedClock(updatedAt),
            idGenerator,
            outboxRepository
        );

        const result = await useCase.execute({
            id: task.id,
            title: "Updated task",
            description: "Updated description",
            status: "in_progress",
            priority: "high",
            dueDate: "2026-12-25"
        });

        expect(result.title).toBe("Updated task");
        expect(enqueue).toHaveBeenCalledOnce();

        const event = enqueue.mock.calls[0]![0];

        expect(event.eventType).toBe("task.updated");
        expect(event.eventId).toBe("event-1");
        expect(event.aggregateId).toBe(task.id);
        expect(event.occurredAt).toBe(updatedAt.toISOString());

        expect(event.payload).toEqual({
            title: "Updated task",
            description: "Updated description",
            status: "in_progress",
            estimatedDurationSeconds: null,
            priority: "high",
            dueDate: "2026-12-25"
        });
    });

    it("does not enqueue TaskUpdatedEvent when saving fails", async () => {
        const { repository, unitOfWork, task } = setup();

        const { outboxRepository, enqueue } =
            createOutboxRepository();

        vi.spyOn(repository, "save").mockRejectedValue(
            new Error("Database error")
        );

        const idGenerator: IdGenerator = {
            generate: vi.fn(() => toEntityId("event-1"))
        };

        const useCase = new UpdateTask(
            repository,
            unitOfWork,
            new FixedClock(updatedAt),
            idGenerator,
            outboxRepository
        );

        await expect(
            useCase.execute({
                id: task.id,
                title: "Updated task"
            })
        ).rejects.toThrow("Database error");

        expect(enqueue).not.toHaveBeenCalled();
        expect(await repository.findById(task.id)).toBe(task);
    });
});
