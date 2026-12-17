import { describe, expect, it } from "vitest";

import { toEntityId } from "../src/shared/identity.js";
import { RelationDeletedEvent } from "../src/domain/events/relation-deleted.event.js";
describe("RelationDeletedEvent", () => {
    it("should create an event with correct properties", () => {
        const occurredAt = new Date("2026-01-05T10:00:00.000Z");

        const event = new RelationDeletedEvent({
            eventId: "event-2",
            aggregateId: toEntityId("relation-1"),
            occurredAt,
            sourceId: toEntityId("task-1"),
            targetId: toEntityId("task-2"),
            type: "blocks"
        });

        expect(event.eventId).toBe("event-2");
        expect(event.aggregateId).toBe("relation-1");
        expect(event.occurredAt.toISOString()).toBe(
            "2026-01-05T10:00:00.000Z"
        );

        expect(event.sourceId).toBe("task-1");
        expect(event.targetId).toBe("task-2");
        expect(event.type).toBe("blocks");

        expect(event.eventType).toBe("relation.deleted");
        expect(event.version).toBe(1);
    });

    it("should protect occurredAt from external mutation", () => {
        const occurredAt = new Date("2026-01-05T10:00:00.000Z");

        const event = new RelationDeletedEvent({
            eventId: "event-2",
            aggregateId: toEntityId("relation-1"),
            occurredAt,
            sourceId: toEntityId("task-1"),
            targetId: toEntityId("task-2"),
            type: "blocks"
        });

        occurredAt.setFullYear(2030);

        expect(event.occurredAt.toISOString()).toBe(
            "2026-01-05T10:00:00.000Z"
        );
    });
});
