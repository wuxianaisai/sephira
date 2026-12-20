import { Task } from "@sephira/core";
import type { TaskPriority, TaskStatus } from "@sephira/core";
import { toEntityId } from "@sephira/core";

interface SerializedTask {
    id: string;
    type: "task";
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    dueDate: string | null;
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

function isTaskPriority(value: unknown): value is TaskPriority {
    return (
        value === "low" ||
        value === "medium" ||
        value === "high" ||
        value === "urgent"
    );
}

function isValidDueDate(value: unknown): value is string | null {
    if (value === null) {
        return true;
    }

    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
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
        priority: task.priority,
        dueDate: task.dueDate,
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

    const priority =
        data.priority === undefined
            ? "medium"
            : data.priority;

    if (!isTaskPriority(priority)) {
        throw new Error("Invalid task priority");
    }

    const dueDate =
        data.dueDate === undefined
            ? null
            : data.dueDate;

    if (!isValidDueDate(dueDate)) {
        throw new Error("Invalid task due date");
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
        priority,
        dueDate,
        estimatedDurationSeconds,
        createdAt: parseDate(data.createdAt),
        updatedAt: parseDate(data.updatedAt)
    });
}
