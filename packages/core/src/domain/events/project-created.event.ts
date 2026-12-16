import {
    DomainEvent,
    type DomainEventProps
} from "./domain-event.js";

interface ProjectCreatedProps extends DomainEventProps {
    readonly title: string;
}

export class ProjectCreatedEvent extends DomainEvent {
    readonly eventType = "project.created";

    readonly title: string;

    constructor(props: ProjectCreatedProps) {
        super(props);
        this.title = props.title;
    }
}