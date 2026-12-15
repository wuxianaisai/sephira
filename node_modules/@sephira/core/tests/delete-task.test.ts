import { describe, expect, it, vi } from "vitest";

import { DeleteTask } from "../src/application/use-cases/delete-task.js";
import type { Repository } from "../src/application/ports/repository.js";
import type { UnitOfWork } from "../src/application/ports/unit-of-work.js";
import { Task } from "../src/domain/entities/task.js";
import { toEntityId } from "../src/shared/identity.js";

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
    function setup() {
        const repository = new InMemoryTaskRepository();
        const unitOfWork = new TestUnitOfWork();

        const task = new Task({
            id: toEntityId("task-1"),
            title: "Task to delete",
            createdAt: new Date("2026-12-15T10:00:00.000Z"),
            updatedAt: new Date("2026-12-15T10:00:00.000Z")
        });

        repository.items.set(task.id, task);

        const useCase = new DeleteTask(repository, unitOfWork);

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
});
