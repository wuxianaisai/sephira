import { Entity } from "./entity.js";
import type { EntityId } from "../../shared/identity.js";
import { ValidationError } from "../../shared/errors.js";

export type GoalStatus =
    | "active"
    | "on_hold"
    | "completed"
    | "archived";

export interface GoalProps {
    id: EntityId;
    title: string;
    description?: string;
    status?: GoalStatus;
    targetDate?: string | null;
    createdAt: Date;
    updatedAt: Date;
}

function validateTargetDate(value: string | null): void {
    if (value === null) {
        return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new ValidationError(
            "Goal target date must use YYYY-MM-DD format"
        );
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
    ) {
        throw new ValidationError("Goal target date is invalid");
    }
}

export class Goal extends Entity {
    readonly title: string;
    readonly description: string;
    readonly status: GoalStatus;
    readonly targetDate: string | null;

    constructor(props: GoalProps) {
        super({
            id: props.id,
            type: "goal",
            createdAt: props.createdAt,
            updatedAt: props.updatedAt
        });

        const title = props.title.trim();

        if (!title) {
            throw new ValidationError("Goal title cannot be empty");
        }

        const targetDate = props.targetDate ?? null;

        validateTargetDate(targetDate);

        this.title = title;
        this.description = props.description?.trim() ?? "";
        this.status = props.status ?? "active";
        this.targetDate = targetDate;
    }

    rename(title: string, updatedAt: Date): Goal {
        return new Goal({
            id: this.id,
            title,
            description: this.description,
            status: this.status,
            targetDate: this.targetDate,
            createdAt: this.createdAt,
            updatedAt
        });
    }

    updateDescription(
        description: string,
        updatedAt: Date
    ): Goal {
        return new Goal({
            id: this.id,
            title: this.title,
            description,
            status: this.status,
            targetDate: this.targetDate,
            createdAt: this.createdAt,
            updatedAt
        });
    }

    changeStatus(status: GoalStatus, updatedAt: Date): Goal {
        return new Goal({
            id: this.id,
            title: this.title,
            description: this.description,
            status,
            targetDate: this.targetDate,
            createdAt: this.createdAt,
            updatedAt
        });
    }

    updateTargetDate(
        targetDate: string | null,
        updatedAt: Date
    ): Goal {
        return new Goal({
            id: this.id,
            title: this.title,
            description: this.description,
            status: this.status,
            targetDate,
            createdAt: this.createdAt,
            updatedAt
        });
    }
}