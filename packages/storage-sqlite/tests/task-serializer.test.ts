import { describe, expect, it } from "vitest";

import { Task, toEntityId } from "@sephira/core";
import {
    serializeTask,
    deserializeTask
} from "../src/serializers/task-serializer.js";

describe("Task serializer", () => {
    const task = new Task({
        id: toEntityId("task-1"),
        title: "Build Sephira",
        description: "Implement SQLite storage",
        status: "in_progress",
        priority: "high",
        dueDate: "2026-12-25",
        estimatedDurationSeconds: 7200,
        createdAt: new Date("2026-12-15T10:00:00.000Z"),
        updatedAt: new Date("2026-12-15T12:00:00.000Z")
    });

    it("serializes a task to JSON", () => {
        const json = serializeTask(task);
        const data = JSON.parse(json);

        expect(data.id).toBe("task-1");
        expect(data.type).toBe("task");
        expect(data.title).toBe("Build Sephira");
        expect(data.description).toBe("Implement SQLite storage");
        expect(data.status).toBe("in_progress");
        expect(data.priority).toBe("high");
        expect(data.dueDate).toBe("2026-12-25");
        expect(data.estimatedDurationSeconds).toBe(7200);
    });

    it("serializes default priority and empty due date", () => {
        const taskWithoutOptionalFields = new Task({
            id: toEntityId("task-2"),
            title: "Task without optional fields",
            createdAt: new Date("2026-12-15T10:00:00.000Z"),
            updatedAt: new Date("2026-12-15T10:00:00.000Z")
        });

        const data = JSON.parse(
            serializeTask(taskWithoutOptionalFields)
        );

        expect(data.priority).toBe("medium");
        expect(data.dueDate).toBeNull();
        expect(data.estimatedDurationSeconds).toBeNull();
    });

    it("restores a task from JSON", () => {
        const restored = deserializeTask(serializeTask(task));

        expect(restored).toBeInstanceOf(Task);
        expect(restored.id).toBe(task.id);
        expect(restored.title).toBe(task.title);
        expect(restored.description).toBe(task.description);
        expect(restored.status).toBe(task.status);
        expect(restored.priority).toBe(task.priority);
        expect(restored.dueDate).toBe(task.dueDate);
        expect(restored.estimatedDurationSeconds).toBe(7200);
        expect(restored.createdAt).toEqual(task.createdAt);
        expect(restored.updatedAt).toEqual(task.updatedAt);
    });

    it("restores old task JSON with backward-compatible defaults", () => {
        const oldData = {
            id: "task-old",
            type: "task",
            title: "Old task",
            description: "",
            status: "todo",
            createdAt: "2026-12-15T10:00:00.000Z",
            updatedAt: "2026-12-15T10:00:00.000Z"
        };

        const restored = deserializeTask(JSON.stringify(oldData));

        expect(restored.id).toBe("task-old");
        expect(restored.priority).toBe("medium");
        expect(restored.dueDate).toBeNull();
        expect(restored.estimatedDurationSeconds).toBeNull();
    });

    it("preserves task fields after restoration and rename", () => {
        const restored = deserializeTask(serializeTask(task));

        const renamed = restored.rename(
            "Build a better Sephira",
            new Date("2026-12-15T13:00:00.000Z")
        );

        expect(renamed.title).toBe("Build a better Sephira");
        expect(renamed.priority).toBe("high");
        expect(renamed.dueDate).toBe("2026-12-25");
        expect(renamed.estimatedDurationSeconds).toBe(7200);
        expect(restored.title).toBe("Build Sephira");
    });

    it("rejects malformed JSON", () => {
        expect(() => deserializeTask("{invalid"))
            .toThrow("Invalid task JSON");
    });

    it("rejects non-canonical ISO dates", () => {
        const data = JSON.parse(serializeTask(task));

        data.createdAt = "2026-12-15T10:00:00Z";

        expect(() => deserializeTask(JSON.stringify(data)))
            .toThrow("Invalid task dates");
    });

    it("rejects an empty task title", () => {
        const data = JSON.parse(serializeTask(task));

        data.title = "   ";

        expect(() => deserializeTask(JSON.stringify(data)))
            .toThrow("Task title cannot be empty");
    });

    it("rejects invalid task data", () => {
        expect(() => deserializeTask("{}"))
            .toThrow("Invalid task data");
    });

    it("rejects an invalid task status", () => {
        const data = JSON.parse(serializeTask(task));

        data.status = "unknown";

        expect(() => deserializeTask(JSON.stringify(data)))
            .toThrow("Invalid task data");
    });

    it("rejects invalid priority", () => {
        const data = JSON.parse(serializeTask(task));

        data.priority = "critical";

        expect(() => deserializeTask(JSON.stringify(data)))
            .toThrow("Invalid task priority");
    });

    it("rejects invalid due date format", () => {
        const data = JSON.parse(serializeTask(task));

        data.dueDate = "25.12.2026";

        expect(() => deserializeTask(JSON.stringify(data)))
            .toThrow("Invalid task due date");
    });

    it("rejects impossible due date", () => {
        const data = JSON.parse(serializeTask(task));

        data.dueDate = "2026-02-30";

        expect(() => deserializeTask(JSON.stringify(data)))
            .toThrow("Invalid task due date");
    });

    it("rejects invalid dates", () => {
        const data = JSON.parse(serializeTask(task));

        data.createdAt = "invalid-date";

        expect(() => deserializeTask(JSON.stringify(data)))
            .toThrow("Invalid task dates");
    });

    it("rejects zero estimated duration", () => {
        const data = JSON.parse(serializeTask(task));

        data.estimatedDurationSeconds = 0;

        expect(() => deserializeTask(JSON.stringify(data)))
            .toThrow("Invalid task estimated duration");
    });

    it("rejects negative estimated duration", () => {
        const data = JSON.parse(serializeTask(task));

        data.estimatedDurationSeconds = -100;

        expect(() => deserializeTask(JSON.stringify(data)))
            .toThrow("Invalid task estimated duration");
    });

    it("rejects fractional estimated duration", () => {
        const data = JSON.parse(serializeTask(task));

        data.estimatedDurationSeconds = 1.5;

        expect(() => deserializeTask(JSON.stringify(data)))
            .toThrow("Invalid task estimated duration");
    });
});
