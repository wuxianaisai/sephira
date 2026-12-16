import {
    DomainEvent,
    type DomainEventProps
} from "./domain-event.js";

interface ProjectDeletedProps extends DomainEventProps {
    readonly title: string;
}

export class ProjectDeletedEvent extends DomainEvent {
    readonly eventType = "project.deleted";

    readonly title: string;

    constructor(props: ProjectDeletedProps) {
        super(props);

        this.title = props.title;
    }
}
