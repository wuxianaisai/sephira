import { describe, expect, it } from "vitest";

import {
    CompleteTaskTree
} from "../src/application/use-cases/complete-task-tree.js";

import type {
    Repository
} from "../src/application/ports/repository.js";

import type {
    RelationRepository
} from "../src/application/ports/relation-repository.js";

import type {
    UnitOfWork
} from "../src/application/ports/unit-of-work.js";

import {
    Task
} from "../src/domain/entities/task.js";

import {
    Relation
} from "../src/domain/entities/relation.js";

import {
    FixedClock
} from "../src/shared/clock.js";

import {
    toEntityId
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

describe("CompleteTaskTree", () => {
    const createdAt = new Date("2026-12-20T10:00:00.000Z");
    const updatedAt = new Date("2026-12-25T12:00:00.000Z");

    function createTask(
        id: string,
        title: string,
        status: "todo" | "in_progress" | "completed" = "todo"
    ): Task {
        return new Task({
            id: toEntityId(id),
            title,
            status,
            createdAt,
            updatedAt: createdAt
        });
    }

    function createRelation(
        id: string,
        sourceId: string,
        targetId: string
    ): Relation {
        return new Relation({
            id: toEntityId(id),
            sourceId: toEntityId(sourceId),
            targetId: toEntityId(targetId),
            type: "task_subtask",
            createdAt
        });
    }

    function setup(
        tasks: Task[],
        relations: Relation[]
    ) {
        const taskRepository = new InMemoryTaskRepository();

        for (const task of tasks) {
            taskRepository.items.set(task.id, task);
        }

        const relationRepository = {
            findByType: async (type: string) =>
                relations.filter((relation) => relation.type === type)
        } as unknown as RelationRepository;

        const unitOfWork = new TestUnitOfWork();

        const useCase = new CompleteTaskTree(
            taskRepository,
            relationRepository,
            unitOfWork,
            new FixedClock(updatedAt)
        );

        return {
            taskRepository,
            unitOfWork,
            useCase
        };
    }

    it("completes the parent and all unfinished nested subtasks", async () => {
        const parent = createTask("parent", "Parent task");
        const child = createTask("child", "Child task", "in_progress");
        const grandchild = createTask("grandchild", "Grandchild task");

        const alreadyCompleted = createTask(
            "completed-child",
            "Already completed",
            "completed"
        );

        const { taskRepository, unitOfWork, useCase } = setup(
            [parent, child, grandchild, alreadyCompleted],
            [
                createRelation("relation-1", "parent", "child"),
                createRelation("relation-2", "child", "grandchild"),
                createRelation("relation-3", "parent", "completed-child")
            ]
        );

        const result = await useCase.execute({
            id: parent.id
        });

        expect(unitOfWork.executeCount).toBe(1);

        expect(result.map((task) => task.id)).toEqual([
            parent.id,
            child.id,
            grandchild.id
        ]);

        expect(
            (await taskRepository.findById(parent.id))?.status
        ).toBe("completed");

        expect(
            (await taskRepository.findById(child.id))?.status
        ).toBe("completed");

        expect(
            (await taskRepository.findById(grandchild.id))?.status
        ).toBe("completed");

        expect(
            (await taskRepository.findById(alreadyCompleted.id))?.status
        ).toBe("completed");
    });

    it("does not enter an infinite loop when relations contain a cycle", async () => {
        const parent = createTask("parent", "Parent");
        const child = createTask("child", "Child");

        const { useCase } = setup(
            [parent, child],
            [
                createRelation("relation-1", "parent", "child"),
                createRelation("relation-2", "child", "parent")
            ]
        );

        const result = await useCase.execute({
            id: parent.id
        });

        expect(result).toHaveLength(2);
        expect(result.every((task) => task.status === "completed")).toBe(true);
    });

    it("returns an empty array when the entire tree is already completed", async () => {
        const parent = createTask("parent", "Parent", "completed");
        const child = createTask("child", "Child", "completed");

        const { useCase } = setup(
            [parent, child],
            [createRelation("relation-1", "parent", "child")]
        );

        const result = await useCase.execute({
            id: parent.id
        });

        expect(result).toEqual([]);
    });

    it("throws when the parent task does not exist", async () => {
        const { useCase } = setup([], []);

        await expect(
            useCase.execute({
                id: toEntityId("missing")
            })
        ).rejects.toThrow("Task not found");
    });
});