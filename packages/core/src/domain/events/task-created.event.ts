import {
    DomainEvent,
    type DomainEventProps
} from "./domain-event.js";

import type { TaskPriority } from "../entities/task.js";

interface TaskCreatedProps extends DomainEventProps {
    readonly title: string;
    readonly priority?: TaskPriority;
    readonly dueDate?: string | null;
    readonly estimatedDurationSeconds?: number | null;
}

export class TaskCreatedEvent extends DomainEvent {
    readonly eventType = "task.created";

    readonly title: string;
    readonly priority: TaskPriority;
    readonly dueDate: string | null;
    readonly estimatedDurationSeconds: number | null;

    constructor(props: TaskCreatedProps) {
        super(props);

        this.title = props.title;
        this.priority = props.priority ?? "medium";
        this.dueDate = props.dueDate ?? null;
        this.estimatedDurationSeconds =
            props.estimatedDurationSeconds ?? null;
    }
}
