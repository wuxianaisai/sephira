import { Task } from "@sephira/core";
import type { TaskStatus } from "@sephira/core";
import { toEntityId } from "@sephira/core";

interface SerializedTask {
    id: string;
    type: "task";
    title: string;
    description: string;
    status: TaskStatus;
    estimatedDurationSeconds: number | null;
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

function parseJson(json: string): unknown {
    try {
        return JSON.parse(json);
    } catch {
        throw new Error("Invalid task JSON");
    }
}

function parseDate(value: string): Date {
    const date = new Date(value);

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString() !== value
    ) {
        throw new Error("Invalid task dates");
    }

    return date;
}

export function serializeTask(task: Task): string {
    const data: SerializedTask = {
        id: task.id,
        type: "task",
        title: task.title,
        description: task.description,
        status: task.status,
        estimatedDurationSeconds: task.estimatedDurationSeconds,
        createdAt: task.createdAt.toISOString(),
        updatedAt: task.updatedAt.toISOString()
    };

    return JSON.stringify(data);
}

export function deserializeTask(json: string): Task {
    const data = parseJson(json);

    if (
        !isRecord(data) ||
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

    const estimatedDurationSeconds =
        data.estimatedDurationSeconds === undefined
            ? null
            : data.estimatedDurationSeconds;

    if (
        estimatedDurationSeconds !== null &&
        (
            typeof estimatedDurationSeconds !== "number" ||
            !Number.isSafeInteger(estimatedDurationSeconds) ||
            estimatedDurationSeconds <= 0
        )
    ) {
        throw new Error("Invalid task estimated duration");
    }

    return new Task({
        id: toEntityId(data.id),
        title: data.title,
        description: data.description,
        status: data.status,
        estimatedDurationSeconds,
        createdAt: parseDate(data.createdAt),
        updatedAt: parseDate(data.updatedAt)
    });
}
