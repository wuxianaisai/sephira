import { describe, expect, it, vi } from "vitest";

import { CreateTask } from "../src/application/use-cases/create-task.js";
import type { Repository } from "../src/application/ports/repository.js";
import type { UnitOfWork } from "../src/application/ports/unit-of-work.js";
import { Task } from "../src/domain/entities/task.js";
import { FixedClock } from "../src/shared/clock.js";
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

describe("CreateTask", () => {
    const now = new Date("2026-12-15T10:00:00.000Z");

    function setup() {
        const repository = new InMemoryTaskRepository();
        const unitOfWork = new TestUnitOfWork();
        const clock = new FixedClock(now);

        const idGenerator = {
            generate: vi.fn(() => toEntityId("task-1"))
        };

        const useCase = new CreateTask(
            repository,
            unitOfWork,
            idGenerator,
            clock
        );

        return {
            repository,
            unitOfWork,
            idGenerator,
            useCase
        };
    }

    it("creates and returns a task", async () => {
        const { useCase } = setup();

        const task = await useCase.execute({
            title: "Learn TypeScript",
            description: "Study application architecture"
        });

        expect(task).toBeInstanceOf(Task);
        expect(task.id).toBe("task-1");
        expect(task.title).toBe("Learn TypeScript");
        expect(task.description).toBe("Study application architecture");
        expect(task.status).toBe("todo");
        expect(task.createdAt).toEqual(now);
        expect(task.updatedAt).toEqual(now);
        expect(task.priority).toBe("medium");
        expect(task.dueDate).toBeNull();
    });

    it("generates an ID for the task", async () => {
        const { useCase, idGenerator } = setup();

        await useCase.execute({
            title: "Test task"
        });

        expect(idGenerator.generate).toHaveBeenCalledOnce();
    });

    it("saves the task inside a unit of work", async () => {
        const { useCase, repository, unitOfWork } = setup();

        const task = await useCase.execute({
            title: "Persist task"
        });

        expect(unitOfWork.executeCount).toBe(1);
        expect(await repository.findById(task.id)).toBe(task);
    });

    it("creates a task with an estimated duration", async () => {
        const { useCase } = setup();

        const task = await useCase.execute({
            title: "Build backend",
            estimatedDurationSeconds: 14400
        });

        expect(task.estimatedDurationSeconds).toBe(14400);
    });

    it("creates a task without an estimated duration by default", async () => {
        const { useCase } = setup();

        const task = await useCase.execute({
            title: "Unplanned task"
        });

        expect(task.estimatedDurationSeconds).toBeNull();
    });

    it("creates a task with priority and due date", async () => {
        const { useCase } = setup();

        const task = await useCase.execute({
            title: "Prepare release",
            priority: "urgent",
            dueDate: "2026-12-25"
        });

        expect(task.priority).toBe("urgent");
        expect(task.dueDate).toBe("2026-12-25");
    });

    it("creates a task with all optional fields", async () => {
        const { useCase } = setup();

        const task = await useCase.execute({
            title: "Complete project",
            description: "Finish the first release",
            estimatedDurationSeconds: 28800,
            priority: "high",
            dueDate: "2026-12-30"
        });

        expect(task.title).toBe("Complete project");
        expect(task.description).toBe("Finish the first release");
        expect(task.estimatedDurationSeconds).toBe(28800);
        expect(task.priority).toBe("high");
        expect(task.dueDate).toBe("2026-12-30");
    });

    it("rejects zero estimated duration", async () => {
        const { useCase } = setup();

        await expect(
            useCase.execute({
                title: "Invalid task",
                estimatedDurationSeconds: 0
            })
        ).rejects.toThrow(
            "Task estimated duration must be a positive safe integer"
        );
    });

    it("rejects negative estimated duration", async () => {
        const { useCase } = setup();

        await expect(
            useCase.execute({
                title: "Invalid task",
                estimatedDurationSeconds: -100
            })
        ).rejects.toThrow(
            "Task estimated duration must be a positive safe integer"
        );
    });

    it("does not save a task when repository saving fails", async () => {
        const { useCase, repository } = setup();

        vi.spyOn(repository, "save").mockRejectedValue(
            new Error("Database error")
        );

        await expect(
            useCase.execute({
                title: "Failed task"
            })
        ).rejects.toThrow("Database error");

        expect(repository.items.size).toBe(0);
    });
});
