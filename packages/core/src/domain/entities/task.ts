import { Entity } from "./entity.js";
import type { EntityId } from "../../shared/identity.js";
import { ValidationError } from "../../shared/errors.js";

export type TaskStatus =
    | "todo"
    | "in_progress"
    | "completed";

export type TaskPriority =
    | "low"
    | "medium"
    | "high"
    | "urgent";

export interface TaskProps {
    id: EntityId;
    title: string;
    description?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    dueDate?: string | null;
    estimatedDurationSeconds?: number | null;
    createdAt: Date;
    updatedAt: Date;
}

function validateDueDate(value: string | null): void {
    if (value === null) {
        return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new ValidationError(
            "Task due date must use YYYY-MM-DD format"
        );
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
    ) {
        throw new ValidationError("Task due date is invalid");
    }
}

export class Task extends Entity {
    readonly title: string;
    readonly description: string;
    readonly status: TaskStatus;
    readonly priority: TaskPriority;
    readonly dueDate: string | null;
    readonly estimatedDurationSeconds: number | null;

    constructor(props: TaskProps) {
        super({
            id: props.id,
            type: "task",
            createdAt: props.createdAt,
            updatedAt: props.updatedAt
        });

        const title = props.title.trim();

        if (!title) {
            throw new ValidationError("Task title cannot be empty");
        }

        const estimatedDurationSeconds =
            props.estimatedDurationSeconds ?? null;

        if (
            estimatedDurationSeconds !== null &&
            (
                !Number.isSafeInteger(estimatedDurationSeconds) ||
                estimatedDurationSeconds <= 0
            )
        ) {
            throw new ValidationError(
                "Task estimated duration must be a positive safe integer"
            );
        }

        const priority = props.priority ?? "medium";

        if (
            !["low", "medium", "high", "urgent"].includes(priority)
        ) {
            throw new ValidationError("Invalid task priority");
        }

        const dueDate = props.dueDate ?? null;

        validateDueDate(dueDate);

        this.title = title;
        this.description = props.description?.trim() ?? "";
        this.status = props.status ?? "todo";
        this.priority = priority;
        this.dueDate = dueDate;
        this.estimatedDurationSeconds = estimatedDurationSeconds;
    }

    rename(title: string, updatedAt: Date): Task {
        return new Task({
            id: this.id,
            title,
            description: this.description,
            status: this.status,
            priority: this.priority,
            dueDate: this.dueDate,
            estimatedDurationSeconds: this.estimatedDurationSeconds,
            createdAt: this.createdAt,
            updatedAt
        });
    }

    updateDescription(
        description: string,
        updatedAt: Date
    ): Task {
        return new Task({
            id: this.id,
            title: this.title,
            description,
            status: this.status,
            priority: this.priority,
            dueDate: this.dueDate,
            estimatedDurationSeconds: this.estimatedDurationSeconds,
            createdAt: this.createdAt,
            updatedAt
        });
    }

    changeStatus(
        status: TaskStatus,
        updatedAt: Date
    ): Task {
        return new Task({
            id: this.id,
            title: this.title,
            description: this.description,
            status,
            priority: this.priority,
            dueDate: this.dueDate,
            estimatedDurationSeconds: this.estimatedDurationSeconds,
            createdAt: this.createdAt,
            updatedAt
        });
    }

    updateEstimatedDuration(
        estimatedDurationSeconds: number | null,
        updatedAt: Date
    ): Task {
        return new Task({
            id: this.id,
            title: this.title,
            description: this.description,
            status: this.status,
            priority: this.priority,
            dueDate: this.dueDate,
            estimatedDurationSeconds,
            createdAt: this.createdAt,
            updatedAt
        });
    }

    updatePriority(
        priority: TaskPriority,
        updatedAt: Date
    ): Task {
        return new Task({
            id: this.id,
            title: this.title,
            description: this.description,
            status: this.status,
            priority,
            dueDate: this.dueDate,
            estimatedDurationSeconds: this.estimatedDurationSeconds,
            createdAt: this.createdAt,
            updatedAt
        });
    }

    updateDueDate(
        dueDate: string | null,
        updatedAt: Date
    ): Task {
        return new Task({
            id: this.id,
            title: this.title,
            description: this.description,
            status: this.status,
            priority: this.priority,
            dueDate,
            estimatedDurationSeconds: this.estimatedDurationSeconds,
            createdAt: this.createdAt,
            updatedAt
        });
    }
}
