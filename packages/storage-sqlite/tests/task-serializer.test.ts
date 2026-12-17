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


    it("restores a task from JSON", () => {
        const restored = deserializeTask(serializeTask(task));

        expect(restored).toBeInstanceOf(Task);
        expect(restored.id).toBe(task.id);
        expect(restored.title).toBe(task.title);
        expect(restored.description).toBe(task.description);
        expect(restored.status).toBe(task.status);
        expect(restored.createdAt).toEqual(task.createdAt);
        expect(restored.updatedAt).toEqual(task.updatedAt);
    });

    it("preserves task behavior after restoration", () => {
        const restored = deserializeTask(serializeTask(task));

        const renamed = restored.rename(
            "Build a better Sephira",
            new Date("2026-12-15T13:00:00.000Z")
        );

        expect(renamed.title).toBe("Build a better Sephira");
        expect(restored.title).toBe("Build Sephira");
    });

    it("rejects invalid task data", () => {
        expect(() => deserializeTask("{}")).toThrow("Invalid task data");
    });

    it("rejects an invalid task status", () => {
        const invalidData = JSON.stringify({
            id: "task-1",
            type: "task",
            title: "Test",
            description: "",
            status: "unknown",
            createdAt: "2026-12-15T10:00:00.000Z",
            updatedAt: "2026-12-15T10:00:00.000Z"
        });

        expect(() => deserializeTask(invalidData)).toThrow(
            "Invalid task data"
        );
    });

    it("rejects invalid dates", () => {
        const invalidData = JSON.stringify({
            id: "task-1",
            type: "task",
            title: "Test",
            description: "",
            status: "todo",
            createdAt: "invalid-date",
            updatedAt: "2026-12-15T10:00:00.000Z"
        });

        expect(() => deserializeTask(invalidData)).toThrow(
            "Invalid task dates"
        );
    });
});
