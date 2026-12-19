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
        expect(data.estimatedDurationSeconds).toBe(7200);
    });

    it("serializes an unset estimate as null", () => {
        const taskWithoutEstimate = new Task({
            id: toEntityId("task-2"),
            title: "Task without estimate",
            createdAt: new Date("2026-12-15T10:00:00.000Z"),
            updatedAt: new Date("2026-12-15T10:00:00.000Z")
        });

        const data = JSON.parse(serializeTask(taskWithoutEstimate));

        expect(data.estimatedDurationSeconds).toBeNull();
    });

    it("restores a task from JSON", () => {
        const restored = deserializeTask(serializeTask(task));

        expect(restored).toBeInstanceOf(Task);
        expect(restored.id).toBe(task.id);
        expect(restored.title).toBe(task.title);
        expect(restored.description).toBe(task.description);
        expect(restored.status).toBe(task.status);
        expect(restored.estimatedDurationSeconds).toBe(7200);
        expect(restored.createdAt).toEqual(task.createdAt);
        expect(restored.updatedAt).toEqual(task.updatedAt);
    });

    it("restores old task JSON without an estimate", () => {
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
        expect(restored.estimatedDurationSeconds).toBeNull();
    });

    it("preserves task behavior after restoration", () => {
        const restored = deserializeTask(serializeTask(task));

        const renamed = restored.rename(
            "Build a better Sephira",
            new Date("2026-12-15T13:00:00.000Z")
        );

        expect(renamed.title).toBe("Build a better Sephira");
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
