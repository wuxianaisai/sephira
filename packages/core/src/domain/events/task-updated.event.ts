import {
    DomainEvent,
    type DomainEventProps
} from "./domain-event.js";

import type {
    TaskPriority,
    TaskStatus
} from "../entities/task.js";

interface TaskUpdatedProps extends DomainEventProps {
    readonly title: string;
    readonly description: string;
    readonly status: TaskStatus;
    readonly priority?: TaskPriority;
    readonly dueDate?: string | null;
    readonly estimatedDurationSeconds?: number | null;
}

export class TaskUpdatedEvent extends DomainEvent {
    readonly eventType = "task.updated";

    readonly title: string;
    readonly description: string;
    readonly status: TaskStatus;
    readonly priority: TaskPriority;
    readonly dueDate: string | null;
    readonly estimatedDurationSeconds: number | null;

    constructor(props: TaskUpdatedProps) {
        super(props);

        this.title = props.title;
        this.description = props.description;
        this.status = props.status;
        this.priority = props.priority ?? "medium";
        this.dueDate = props.dueDate ?? null;
        this.estimatedDurationSeconds =
            props.estimatedDurationSeconds ?? null;
    }
}
