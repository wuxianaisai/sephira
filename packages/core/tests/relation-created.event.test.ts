import { describe, expect, it } from "vitest";

import { toEntityId } from "../src/shared/identity.js";
import { RelationCreatedEvent } from "../src/domain/events/relation-created.event.js";

describe("RelationCreatedEvent", () => {
    it("should create an event with correct properties", () => {
        const occurredAt = new Date("2026-01-01T10:00:00.000Z");

        const event = new RelationCreatedEvent({
            eventId: "event-1",
            aggregateId: toEntityId("relation-1"),
            occurredAt,
            sourceId: toEntityId("task-1"),
            targetId: toEntityId("task-2"),
            type: "depends_on"
        });

        expect(event.eventId).toBe("event-1");
        expect(event.aggregateId).toBe("relation-1");
        expect(event.occurredAt.toISOString()).toBe(
            "2026-01-01T10:00:00.000Z"
        );

        expect(event.sourceId).toBe("task-1");
        expect(event.targetId).toBe("task-2");
        expect(event.type).toBe("depends_on");

        expect(event.eventType).toBe("relation.created");
        expect(event.version).toBe(1);
    });

    it("should protect occurredAt from external mutation", () => {
        const occurredAt = new Date("2026-01-01T10:00:00.000Z");

        const event = new RelationCreatedEvent({
            eventId: "event-1",
            aggregateId: toEntityId("relation-1"),
            occurredAt,
            sourceId: toEntityId("task-1"),
            targetId: toEntityId("task-2"),
            type: "depends_on"
        });

        occurredAt.setFullYear(2030);

        expect(event.occurredAt.toISOString()).toBe(
            "2026-01-01T10:00:00.000Z"
        );

        const returnedDate = event.occurredAt;
        returnedDate.setFullYear(2035);

        expect(event.occurredAt.toISOString()).toBe(
            "2026-01-01T10:00:00.000Z"
        );
    });
});
