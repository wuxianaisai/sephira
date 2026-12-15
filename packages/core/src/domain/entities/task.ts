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
    createdAt: Date;
    updatedAt: Date;
}

export class Task extends Entity {
    readonly title: string;
    readonly description: string;
    readonly status: TaskStatus;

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

        this.title = title;
        this.description = props.description?.trim() ?? "";
        this.status = props.status ?? "todo";
    }

    rename(title: string, updatedAt: Date): Task {
        return new Task({
            id: this.id,
            title,
            description: this.description,
            status: this.status,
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
            createdAt: this.createdAt,
            updatedAt
        });
    }
}
