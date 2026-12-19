import { Entity } from "./entity.js";
import type { EntityId } from "../../shared/identity.js";
import { ValidationError } from "../../shared/errors.js";

export type TaskStatus =
    | "todo"
    | "in_progress"
    | "completed";

export interface TaskProps {
    id: EntityId;
    title: string;
    description?: string;
    status?: TaskStatus;
    estimatedDurationSeconds?: number | null;
    createdAt: Date;
    updatedAt: Date;
}

export class Task extends Entity {
    readonly title: string;
    readonly description: string;
    readonly status: TaskStatus;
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

        this.title = title;
        this.description = props.description?.trim() ?? "";
        this.status = props.status ?? "todo";
        this.estimatedDurationSeconds = estimatedDurationSeconds;
    }

    rename(title: string, updatedAt: Date): Task {
        return new Task({
            id: this.id,
            title,
            description: this.description,
            status: this.status,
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
            estimatedDurationSeconds,
            createdAt: this.createdAt,
            updatedAt
        });
    }
}
