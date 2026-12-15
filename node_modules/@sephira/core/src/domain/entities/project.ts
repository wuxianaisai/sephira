import { Entity } from "./entity.js";
import type { EntityId } from "../../shared/identity.js";
import { ValidationError } from "../../shared/errors.js";

export type ProjectStatus =
    | "active"
    | "on_hold"
    | "completed"
    | "archived";

export interface ProjectProps {
    id: EntityId;
    title: string;
    description?: string;
    status?: ProjectStatus;
    createdAt: Date;
    updatedAt: Date;
}

export class Project extends Entity {
    readonly title: string;
    readonly description?: string;
    readonly status: ProjectStatus;

    constructor(props: ProjectProps) {
        super({
            id: props.id,
            type: "project",
            createdAt: props.createdAt,
            updatedAt: props.updatedAt
        });

        const title = props.title.trim();

        if (!title) {
            throw new ValidationError("Project title cannot be empty");
        }

        this.title = title;
        this.description = props.description?.trim();
        this.status = props.status ?? "active";
    }

    rename(title: string, updatedAt: Date): Project {
        return new Project({
            id: this.id,
            title,
            description: this.description,
            status: this.status,
            createdAt: this.createdAt,
            updatedAt
        });
    }

    updateDescription(
        description: string | undefined,
        updatedAt: Date
    ): Project {
        return new Project({
            id: this.id,
            title: this.title,
            description,
            status: this.status,
            createdAt: this.createdAt,
            updatedAt
        });
    }

    changeStatus(status: ProjectStatus, updatedAt: Date): Project {
        return new Project({
            id: this.id,
            title: this.title,
            description: this.description,
            status,
            createdAt: this.createdAt,
            updatedAt
        });
    }
}