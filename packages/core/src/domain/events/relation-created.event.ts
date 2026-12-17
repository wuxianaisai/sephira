import type { EntityId } from "../../shared/identity.js";

import {
    DomainEvent,
    type DomainEventProps
} from "./domain-event.js";

interface RelationCreatedProps extends DomainEventProps {
    readonly sourceId: EntityId;
    readonly targetId: EntityId;
    readonly type: string;
}

export class RelationCreatedEvent extends DomainEvent {
    readonly eventType = "relation.created";

    readonly sourceId: EntityId;
    readonly targetId: EntityId;
    readonly type: string;

    constructor(props: RelationCreatedProps) {
        super(props);

        this.sourceId = props.sourceId;
        this.targetId = props.targetId;
        this.type = props.type;
    }
}
