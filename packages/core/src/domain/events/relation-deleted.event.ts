import {
    DomainEvent,
    type DomainEventProps
} from "./domain-event.js";

interface RelationDeletedProps extends DomainEventProps {
    readonly sourceId: string;
    readonly targetId: string;
    readonly type: string;
}

export class RelationDeletedEvent extends DomainEvent {
    readonly eventType = "relation.deleted";

    readonly sourceId: string;
    readonly targetId: string;
    readonly type: string;

    constructor(props: RelationDeletedProps) {
        super(props);

        this.sourceId = props.sourceId;
        this.targetId = props.targetId;
        this.type = props.type;
    }
}
