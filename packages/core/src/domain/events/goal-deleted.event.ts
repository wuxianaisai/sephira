import {
    DomainEvent,
    type DomainEventProps
} from "./domain-event.js";

interface GoalDeletedProps extends DomainEventProps {
    readonly title: string;
}

export class GoalDeletedEvent extends DomainEvent {
    readonly eventType = "goal.deleted";

    readonly title: string;

    constructor(props: GoalDeletedProps) {
        super(props);

        this.title = props.title;
    }
}