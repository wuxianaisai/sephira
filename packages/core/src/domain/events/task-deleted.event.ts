import {
    DomainEvent,
    type DomainEventProps
} from "./domain-event.js";

interface TaskDeletedProps extends DomainEventProps {
    readonly title: string;
}

export class TaskDeletedEvent extends DomainEvent {
    readonly eventType = "task.deleted";

    readonly title: string;

    constructor(props: TaskDeletedProps) {
        super(props);

        this.title = props.title;
    }
}
