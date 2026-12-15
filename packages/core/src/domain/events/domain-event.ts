
import type { EntityId } from "../../shared/identity.js";

export interface DomainEventProps {
  readonly eventId: string;
  readonly aggregateId: EntityId;
  readonly occurredAt: Date;
}

export abstract class DomainEvent {
  protected constructor(
    private readonly props: DomainEventProps
  ) {}

  get eventId(): string {
    return this.props.eventId;
  }

  get aggregateId(): EntityId {
    return this.props.aggregateId;
  }

  get occurredAt(): Date {
    return new Date(this.props.occurredAt.getTime());
  }

  abstract readonly eventType: string;

  get version(): number {
    return 1;
  }
}
