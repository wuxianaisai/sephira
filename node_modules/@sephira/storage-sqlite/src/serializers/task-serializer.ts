import { Task } from "@sephira/core";
import type { TaskStatus } from "@sephira/core";
import { toEntityId } from "@sephira/core";

interface SerializedTask {
    id: string;
    type: "task";
    title: string;
    description: string;
    status: TaskStatus;
    createdAt: string;
    updatedAt: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

function isTaskStatus(value: unknown): value is TaskStatus {
    return (
        value === "todo" ||
        value === "in_progress" ||
        value === "completed"
    );
}

export function serializeTask(task: Task): string {
    const data: SerializedTask = {
        id: task.id,
        type: "task",
        title: task.title,
        description: task.description,
        status: task.status,
        createdAt: task.createdAt.toISOString(),
        updatedAt: task.updatedAt.toISOString()
    };

    return JSON.stringify(data);
}

export function deserializeTask(json: string): Task {
    const data: unknown = JSON.parse(json);

    if (!isRecord(data)) {
        throw new Error("Invalid task data");
    }

    if (
        typeof data.id !== "string" ||
        data.type !== "task" ||
        typeof data.title !== "string" ||
        typeof data.description !== "string" ||
        !isTaskStatus(data.status) ||
        typeof data.createdAt !== "string" ||
        typeof data.updatedAt !== "string"
    ) {
        throw new Error("Invalid task data");
    }

    const createdAt = new Date(data.createdAt);
    const updatedAt = new Date(data.updatedAt);

    if (
        Number.isNaN(createdAt.getTime()) ||
        Number.isNaN(updatedAt.getTime())
    ) {
        throw new Error("Invalid task dates");
    }

    return new Task({
        id: toEntityId(data.id),
        title: data.title,
        description: data.description,
        status: data.status,
        createdAt,
        updatedAt
    });
}
