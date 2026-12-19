import type { EntityId } from "../../shared/identity.js";
import { ValidationError } from "../../shared/errors.js";

export interface FocusSessionProps {
    id: EntityId;
    taskId?: EntityId | null;
    startedAt: Date;
    endedAt: Date;
    durationSeconds: number;
}

export class FocusSession {
    readonly id: EntityId;
    readonly taskId: EntityId | null;
    readonly durationSeconds: number;

    private readonly startDate: Date;
    private readonly endDate: Date;

    get startedAt(): Date {
        return new Date(this.startDate.getTime());
    }

    get endedAt(): Date {
        return new Date(this.endDate.getTime());
    }

    constructor(props: FocusSessionProps) {
        if (
            !(props.startedAt instanceof Date) ||
            Number.isNaN(props.startedAt.getTime())
        ) {
            throw new ValidationError(
                "Invalid focus session start date"
            );
        }

        if (
            !(props.endedAt instanceof Date) ||
            Number.isNaN(props.endedAt.getTime())
        ) {
            throw new ValidationError(
                "Invalid focus session end date"
            );
        }

        if (props.endedAt.getTime() < props.startedAt.getTime()) {
            throw new ValidationError(
                "Focus session cannot end before it starts"
            );
        }

        if (
            !Number.isSafeInteger(props.durationSeconds) ||
            props.durationSeconds <= 0
        ) {
            throw new ValidationError(
                "Focus session duration must be a positive integer"
            );
        }

        this.id = props.id;
        this.taskId = props.taskId ?? null;
        this.startDate = new Date(props.startedAt.getTime());
        this.endDate = new Date(props.endedAt.getTime());
        this.durationSeconds = props.durationSeconds;
    }
}
