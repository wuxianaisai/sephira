import {
    DomainEvent,
    type DomainEventProps
} from "./domain-event.js";

interface TaskCreatedProps extends DomainEventProps {
    readonly title: string;
    readonly estimatedDurationSeconds?: number | null;
}

export class TaskCreatedEvent extends DomainEvent {
    readonly eventType = "task.created";

    readonly title: string;
    readonly estimatedDurationSeconds: number | null;

    constructor(props: TaskCreatedProps) {
        super(props);

        this.title = props.title;
        this.estimatedDurationSeconds =
            props.estimatedDurationSeconds ?? null;
    }
}
