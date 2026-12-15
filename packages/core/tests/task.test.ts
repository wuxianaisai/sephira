import { describe, expect, it } from "vitest";
import { ValidationError } from "../src/shared/errors.js";
import { Task } from "../src/domain/entities/task.js";
import { toEntityId } from "../src/shared/identity.js";

describe("Task", () => {
    const createdAt = new Date("2026-12-15T10:00:00.000Z");

    function createTask() {
        return new Task({
            id: toEntityId("task-1"),
            title: "Learn TypeScript",
            description: "Study advanced TypeScript",
            createdAt,
            updatedAt: createdAt
        });
    }

    it("creates a task with default status", () => {
        const task = createTask();

        expect(task.id).toBe("task-1");
        expect(task.type).toBe("task");
        expect(task.title).toBe("Learn TypeScript");
        expect(task.description).toBe("Study advanced TypeScript");
        expect(task.status).toBe("todo");
    });

    it("rejects an empty title", () => {
        expect(() => new Task({
            id: toEntityId("task-1"),
            title: "   ",
            createdAt,
            updatedAt: createdAt
        })).toThrow("Task title cannot be empty");
    });

    it("trims title and description", () => {
        const task = new Task({
            id: toEntityId("task-1"),
            title: "  Learn TypeScript  ",
            description: "  Study types  ",
            createdAt,
            updatedAt: createdAt
        });

        expect(task.title).toBe("Learn TypeScript");
        expect(task.description).toBe("Study types");
    });

    it("renames a task without mutating the original", () => {
        const task = createTask();
        const updatedAt = new Date("2026-12-15T11:00:00.000Z");

        const renamedTask = task.rename("Learn React", updatedAt);

        expect(renamedTask.title).toBe("Learn React");
        expect(task.title).toBe("Learn TypeScript");
        expect(renamedTask.updatedAt).toEqual(updatedAt);
        expect(renamedTask.id).toBe(task.id);
    });

    it("updates description without mutating the original", () => {
        const task = createTask();

        const updatedTask = task.updateDescription(
            "Learn TypeScript deeply",
            new Date("2026-12-15T11:00:00.000Z")
        );

        expect(updatedTask.description).toBe("Learn TypeScript deeply");
        expect(task.description).toBe("Study advanced TypeScript");
    });

    it("changes task status without mutating the original", () => {
        const task = createTask();

        const updatedTask = task.changeStatus(
            "in_progress",
            new Date("2026-12-15T11:00:00.000Z")
        );

        expect(updatedTask.status).toBe("in_progress");
        expect(task.status).toBe("todo");
    });
});
