
import { describe, expect, it } from "vitest";

import type {
  EventBus,
  EventHandler
} from "../src/application/ports/event-bus.js";

import type { DomainEvent } from "../src/domain/events/domain-event.js";
import { TaskCreatedEvent } from "../src/domain/events/task-created.event.js";
import { toEntityId } from "../src/shared/identity.js";

class TestEventBus implements EventBus {
  private readonly handlers = new Map<
    string,
    Set<EventHandler<DomainEvent>>
  >();

  async publish(event: DomainEvent): Promise<void> {
    const handlers = this.handlers.get(event.eventType);

    if (!handlers) return;

    await Promise.all(
      [...handlers].map((handler) => handler(event))
    );
  }

  subscribe<T extends DomainEvent>(
    eventType: string,
    handler: EventHandler<T>
  ): () => void {
    let handlers = this.handlers.get(eventType);

    if (!handlers) {
      handlers = new Set();
      this.handlers.set(eventType, handlers);
    }

    handlers.add(handler as EventHandler<DomainEvent>);

    return () => {
      handlers?.delete(handler as EventHandler<DomainEvent>);
    };
  }
}

describe("EventBus", () => {
  it("publishes events to subscribers", async () => {
    const bus = new TestEventBus();
    let receivedTitle = "";

    bus.subscribe<TaskCreatedEvent>(
      "task.created",
      (event) => {
        receivedTitle = event.title;
      }
    );

    const event = new TaskCreatedEvent({
      eventId: "event-001",
      aggregateId: toEntityId("task-001"),
      occurredAt: new Date(),
      title: "Build Sephira"
    });

    await bus.publish(event);

    expect(receivedTitle).toBe("Build Sephira");
  });

  it("stops notifying after unsubscribe", async () => {
    const bus = new TestEventBus();
    let calls = 0;

    const unsubscribe = bus.subscribe<TaskCreatedEvent>(
      "task.created",
      () => {
        calls++;
      }
    );

    unsubscribe();

    await bus.publish(
      new TaskCreatedEvent({
        eventId: "event-002",
        aggregateId: toEntityId("task-002"),
        occurredAt: new Date(),
        title: "Another task"
      })
    );

    expect(calls).toBe(0);
  });
});
