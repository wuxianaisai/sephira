
import { describe, expect, it } from "vitest";

import { TaskCreatedEvent } from "../src/domain/events/task-created.event.js";
import { toEntityId } from "../src/shared/identity.js";

describe("TaskCreatedEvent", () => {
  it("stores event information", () => {
    const occurredAt = new Date("2026-12-15T10:00:00.000Z");

    const event = new TaskCreatedEvent({
      eventId: "event-001",
      aggregateId: toEntityId("task-001"),
      occurredAt,
      title: "Learn TypeScript"
    });

    expect(event.eventId).toBe("event-001");
    expect(event.aggregateId).toBe("task-001");
    expect(event.eventType).toBe("task.created");
    expect(event.title).toBe("Learn TypeScript");
    expect(event.version).toBe(1);
    expect(event.occurredAt).toEqual(occurredAt);
  });

  it("returns a copy of occurredAt", () => {
    const event = new TaskCreatedEvent({
      eventId: "event-002",
      aggregateId: toEntityId("task-002"),
      occurredAt: new Date("2026-12-15T10:00:00.000Z"),
      title: "Test event"
    });

    const date = event.occurredAt;
    date.setFullYear(2000);

    expect(event.occurredAt.getFullYear()).toBe(2026);
  });
});
