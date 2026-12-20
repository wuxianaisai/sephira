import { describe, expect, it } from "vitest";

import type { DomainEvent } from "../src/domain/events/domain-event.js";

import { TaskCreatedEvent } from "../src/domain/events/task-created.event.js";
import { TaskUpdatedEvent } from "../src/domain/events/task-updated.event.js";
import { TaskDeletedEvent } from "../src/domain/events/task-deleted.event.js";

import { ProjectCreatedEvent } from "../src/domain/events/project-created.event.js";
import { ProjectUpdatedEvent } from "../src/domain/events/project-updated.event.js";
import { ProjectDeletedEvent } from "../src/domain/events/project-deleted.event.js";

import { RelationCreatedEvent } from "../src/domain/events/relation-created.event.js";
import { RelationDeletedEvent } from "../src/domain/events/relation-deleted.event.js";

import {
    deserializeDomainEvent,
    serializeDomainEvent
} from "../src/domain/events/domain-event-serializer.js";

import { toEntityId } from "../src/shared/identity.js";

const occurredAt = new Date("2026-12-17T10:30:00.000Z");

function createEvents(): DomainEvent[] {
    return [
        new TaskCreatedEvent({
            eventId: "event-task-created",
            aggregateId: toEntityId("task-001"),
            occurredAt,
            title: "Learn TypeScript",
            estimatedDurationSeconds: null,
            priority: "medium",
            dueDate: null
        }),

        new TaskUpdatedEvent({
            eventId: "event-task-updated",
            aggregateId: toEntityId("task-001"),
            occurredAt,
            title: "Learn TypeScript",
            description: "Study advanced TypeScript",
            status: "in_progress",
            estimatedDurationSeconds: null,
            priority: "medium",
            dueDate: null
        }),

        new TaskDeletedEvent({
            eventId: "event-task-deleted",
            aggregateId: toEntityId("task-001"),
            occurredAt,
            title: "Learn TypeScript"
        }),

        new ProjectCreatedEvent({
            eventId: "event-project-created",
            aggregateId: toEntityId("project-001"),
            occurredAt,
            title: "Sephira"
        }),

        new ProjectUpdatedEvent({
            eventId: "event-project-updated",
            aggregateId: toEntityId("project-001"),
            occurredAt,
            title: "Sephira",
            description: "Personal operating system",
            status: "active"
        }),

        new ProjectDeletedEvent({
            eventId: "event-project-deleted",
            aggregateId: toEntityId("project-001"),
            occurredAt,
            title: "Sephira"
        }),

        new RelationCreatedEvent({
            eventId: "event-relation-created",
            aggregateId: toEntityId("relation-001"),
            occurredAt,
            sourceId: toEntityId("task-001"),
            targetId: toEntityId("project-001"),
            type: "belongs_to"
        }),

        new RelationDeletedEvent({
            eventId: "event-relation-deleted",
            aggregateId: toEntityId("relation-001"),
            occurredAt,
            sourceId: "task-001",
            targetId: "project-001",
            type: "belongs_to"
        })
    ];
}

describe("DomainEventSerializer", () => {
    describe("serializeDomainEvent", () => {
        it("should serialize all supported domain events", () => {
            const events = createEvents();

            const serialized = events.map(serializeDomainEvent);

            expect(serialized).toHaveLength(8);

            expect(serialized.map((event) => event.eventType)).toEqual([
                "task.created",
                "task.updated",
                "task.deleted",
                "project.created",
                "project.updated",
                "project.deleted",
                "relation.created",
                "relation.deleted"
            ]);
        });

        it("should preserve common event properties", () => {
            const event = createEvents()[0];

            if (!event) {
                throw new Error("Expected task.created event");
            }

            const serialized = serializeDomainEvent(event);

            expect(serialized).toEqual({
                eventId: "event-task-created",
                eventType: "task.created",
                aggregateId: "task-001",
                occurredAt: "2026-12-17T10:30:00.000Z",
                version: 1,
                payload: {
                    title: "Learn TypeScript",
                    estimatedDurationSeconds: null,
                    priority: "medium",
                    dueDate: null
                }
            });
        });

        it("restores old task.created events without an estimate", () => {
            const restored = deserializeDomainEvent({
                eventId: "event-old",
                eventType: "task.created",
                aggregateId: "task-001",
                occurredAt: "2026-12-17T10:30:00.000Z",
                version: 1,
                payload: {
                    title: "Old task"
                }
            });

            expect(restored).toBeInstanceOf(TaskCreatedEvent);
            expect(
                (restored as TaskCreatedEvent).estimatedDurationSeconds
            ).toBeNull();
        });

        it("restores old task.updated events without an estimate", () => {
            const restored = deserializeDomainEvent({
                eventId: "event-old",
                eventType: "task.updated",
                aggregateId: "task-001",
                occurredAt: "2026-12-17T10:30:00.000Z",
                version: 1,
                payload: {
                    title: "Old task",
                    description: "",
                    status: "todo"
                }
            });

            expect(restored).toBeInstanceOf(TaskUpdatedEvent);
            expect(
                (restored as TaskUpdatedEvent).estimatedDurationSeconds
            ).toBeNull();
        });

        it("rejects invalid estimated duration in task events", () => {
            expect(() => deserializeDomainEvent({
                eventId: "event-invalid",
                eventType: "task.created",
                aggregateId: "task-001",
                occurredAt: "2026-12-17T10:30:00.000Z",
                version: 1,
                payload: {
                    title: "Task",
                    estimatedDurationSeconds: -100
                }
            })).toThrow(
                "Invalid domain event: payload.estimatedDurationSeconds must be null or a positive safe integer"
            );
        });

        it("should serialize undefined project description as null", () => {
            const event = new ProjectUpdatedEvent({
                eventId: "event-project-updated",
                aggregateId: toEntityId("project-001"),
                occurredAt,
                title: "Sephira",
                description: undefined,
                status: "active"
            });

            const serialized = serializeDomainEvent(event);

            expect(serialized.payload).toEqual({
                title: "Sephira",
                description: null,
                status: "active"
            });
        });
    });

    describe("deserializeDomainEvent", () => {
        it("should restore all supported event classes", () => {
            const events = createEvents();

            const restored = events.map((event) =>
                deserializeDomainEvent(serializeDomainEvent(event))
            );

            expect(restored[0]).toBeInstanceOf(TaskCreatedEvent);
            expect(restored[1]).toBeInstanceOf(TaskUpdatedEvent);
            expect(restored[2]).toBeInstanceOf(TaskDeletedEvent);

            expect(restored[3]).toBeInstanceOf(ProjectCreatedEvent);
            expect(restored[4]).toBeInstanceOf(ProjectUpdatedEvent);
            expect(restored[5]).toBeInstanceOf(ProjectDeletedEvent);

            expect(restored[6]).toBeInstanceOf(RelationCreatedEvent);
            expect(restored[7]).toBeInstanceOf(RelationDeletedEvent);
        });

        it("should preserve event data after serialization and restoration", () => {
            const events = createEvents();

            for (const event of events) {
                const restored = deserializeDomainEvent(
                    serializeDomainEvent(event)
                );

                expect(restored).toEqual(event);
                expect(restored.eventId).toBe(event.eventId);
                expect(restored.eventType).toBe(event.eventType);
                expect(restored.aggregateId).toBe(event.aggregateId);
                expect(restored.occurredAt).toEqual(event.occurredAt);
                expect(restored.version).toBe(event.version);
            }
        });

        it("should restore undefined project description from null", () => {
            const event = new ProjectUpdatedEvent({
                eventId: "event-project-updated",
                aggregateId: toEntityId("project-001"),
                occurredAt,
                title: "Sephira",
                description: undefined,
                status: "active"
            });

            const restored = deserializeDomainEvent(
                serializeDomainEvent(event)
            );

            expect(restored).toBeInstanceOf(ProjectUpdatedEvent);

            expect(
                (restored as ProjectUpdatedEvent).description
            ).toBeUndefined();
        });

        it("should preserve relation identifiers and type", () => {
            const event = new RelationCreatedEvent({
                eventId: "event-relation-created",
                aggregateId: toEntityId("relation-001"),
                occurredAt,
                sourceId: toEntityId("task-001"),
                targetId: toEntityId("project-001"),
                type: "belongs_to"
            });

            const restored = deserializeDomainEvent(
                serializeDomainEvent(event)
            );

            expect(restored).toBeInstanceOf(RelationCreatedEvent);

            const relationEvent = restored as RelationCreatedEvent;

            expect(relationEvent.sourceId).toBe("task-001");
            expect(relationEvent.targetId).toBe("project-001");
            expect(relationEvent.type).toBe("belongs_to");
        });
    });

    describe("invalid serialized events", () => {
        const validEvent = {
            eventId: "event-001",
            eventType: "task.created",
            aggregateId: "task-001",
            occurredAt: "2026-12-17T10:30:00.000Z",
            version: 1,
            payload: {
                title: "Learn TypeScript"
            }
        };

        it("should reject unknown event types", () => {
            expect(() =>
                deserializeDomainEvent({
                    ...validEvent,
                    eventType: "task.unknown"
                })
            ).toThrow("Unknown domain event type: task.unknown");
        });

        it("should reject unsupported event versions", () => {
            expect(() =>
                deserializeDomainEvent({
                    ...validEvent,
                    version: 2
                })
            ).toThrow("Unsupported domain event version: 2");
        });

        it("should reject empty event identifiers", () => {
            expect(() =>
                deserializeDomainEvent({
                    ...validEvent,
                    eventId: ""
                })
            ).toThrow(
                "Invalid domain event: eventId must be a non-empty string"
            );
        });

        it("should reject empty aggregate identifiers", () => {
            expect(() =>
                deserializeDomainEvent({
                    ...validEvent,
                    aggregateId: " "
                })
            ).toThrow(
                "Invalid domain event: aggregateId must be a non-empty string"
            );
        });

        it("should reject invalid dates", () => {
            expect(() =>
                deserializeDomainEvent({
                    ...validEvent,
                    occurredAt: "not-a-date"
                })
            ).toThrow(
                "Invalid domain event: occurredAt must be a canonical ISO date"
            );
        });

        it("should reject non-canonical dates", () => {
            expect(() =>
                deserializeDomainEvent({
                    ...validEvent,
                    occurredAt: "2026-12-17T10:30:00Z"
                })
            ).toThrow(
                "Invalid domain event: occurredAt must be a canonical ISO date"
            );
        });

        it("should reject missing payload", () => {
            expect(() =>
                deserializeDomainEvent({
                    ...validEvent,
                    payload: null
                })
            ).toThrow(
                "Invalid domain event: payload must be an object"
            );
        });

        it("should reject invalid task status", () => {
            expect(() =>
                deserializeDomainEvent({
                    ...validEvent,
                    eventType: "task.updated",
                    payload: {
                        title: "Task",
                        description: "",
                        status: "invalid"
                    }
                })
            ).toThrow(
                "Invalid domain event: payload.status is invalid"
            );
        });

        it("should reject invalid project status", () => {
            expect(() =>
                deserializeDomainEvent({
                    ...validEvent,
                    eventType: "project.updated",
                    payload: {
                        title: "Project",
                        description: null,
                        status: "invalid"
                    }
                })
            ).toThrow(
                "Invalid domain event: payload.status is invalid"
            );
        });

        it("should reject invalid relation identifiers", () => {
            expect(() =>
                deserializeDomainEvent({
                    ...validEvent,
                    eventType: "relation.created",
                    payload: {
                        sourceId: "",
                        targetId: "project-001",
                        type: "belongs_to"
                    }
                })
            ).toThrow(
                "Invalid domain event: payload.sourceId must be a non-empty string"
            );
        });

        it("should reject non-object input", () => {
            expect(() =>
                deserializeDomainEvent(null)
            ).toThrow(
                "Invalid domain event: event must be an object"
            );
        });

        it("should reject non-object payload", () => {
            expect(() =>
                deserializeDomainEvent({
                    ...validEvent,
                    payload: []
                })
            ).toThrow(
                "Invalid domain event: payload must be an object"
            );
        });
    });
});
