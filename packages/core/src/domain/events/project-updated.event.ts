import {
    DomainEvent,
    type DomainEventProps
} from "./domain-event.js";

import type { ProjectStatus } from "../entities/project.js";

interface ProjectUpdatedProps extends DomainEventProps {
    readonly title: string;
    readonly description: string | undefined;
    readonly status: ProjectStatus;
}

export class ProjectUpdatedEvent extends DomainEvent {
    readonly eventType = "project.updated";

    readonly title: string;
    readonly description: string | undefined;
    readonly status: ProjectStatus;

    constructor(props: ProjectUpdatedProps) {
        super(props);

        this.title = props.title;
        this.description = props.description;
        this.status = props.status;
    }
}
