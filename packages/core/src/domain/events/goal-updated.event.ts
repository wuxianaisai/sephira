import {
    DomainEvent,
    type DomainEventProps
} from "./domain-event.js";

import type { GoalStatus } from "../entities/goal.js";

interface GoalUpdatedProps extends DomainEventProps {
    readonly title: string;
    readonly description: string;
    readonly status: GoalStatus;
    readonly targetDate: string | null;
}

export class GoalUpdatedEvent extends DomainEvent {
    readonly eventType = "goal.updated";

    readonly title: string;
    readonly description: string;
    readonly status: GoalStatus;
    readonly targetDate: string | null;

    constructor(props: GoalUpdatedProps) {
        super(props);

        this.title = props.title;
        this.description = props.description;
        this.status = props.status;
        this.targetDate = props.targetDate;
    }
}