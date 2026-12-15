
import type { DomainEvent } from "../../domain/events/domain-event.js";

export type EventHandler<T extends DomainEvent> = (
  event: T
) => void | Promise<void>;

export interface EventBus {
  publish(event: DomainEvent): Promise<void>;

  subscribe<T extends DomainEvent>(
    eventType: string,
    handler: EventHandler<T>
  ): () => void;
}
