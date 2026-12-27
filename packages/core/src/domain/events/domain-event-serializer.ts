import type { EntityId } from "../../shared/identity.js";
import { toEntityId } from "../../shared/identity.js";

import type { DomainEvent } from "./domain-event.js";
import type { SerializedDomainEvent } from "./serialized-domain-event.js";

import { TaskCreatedEvent } from "./task-created.event.js";
import { TaskUpdatedEvent } from "./task-updated.event.js";
import { TaskDeletedEvent } from "./task-deleted.event.js";

import { ProjectCreatedEvent } from "./project-created.event.js";
import { ProjectUpdatedEvent } from "./project-updated.event.js";
import { ProjectDeletedEvent } from "./project-deleted.event.js";

import { GoalCreatedEvent } from "./goal-created.event.js";
import { GoalUpdatedEvent } from "./goal-updated.event.js";
import { GoalDeletedEvent } from "./goal-deleted.event.js";

import { RelationCreatedEvent } from "./relation-created.event.js";
import { RelationDeletedEvent } from "./relation-deleted.event.js";

import type {
    TaskPriority,
    TaskStatus
} from "../entities/task.js";
import type { ProjectStatus } from "../entities/project.js";
import type { GoalStatus } from "../entities/goal.js";

const TASK_STATUSES: readonly TaskStatus[] = [
    "todo",
    "in_progress",
    "completed"
];

const TASK_PRIORITIES: readonly TaskPriority[] = [
    "low",
    "medium",
    "high",
    "urgent"
];

const PROJECT_STATUSES: readonly ProjectStatus[] = [
    "active",
    "on_hold",
    "completed",
    "archived"
];

const GOAL_STATUSES: readonly GoalStatus[] = [
    "active",
    "on_hold",
    "completed",
    "archived"
];

const SUPPORTED_EVENT_VERSION = 1;

function assertNonEmptyString(
    value: unknown,
    field: string
): asserts value is string {
    if (
        typeof value !== "string" ||
        value.trim().length === 0
    ) {
        throw new Error(
            `Invalid domain event: ${field} must be a non-empty string`
        );
    }
}

function assertString(
    value: unknown,
    field: string
): asserts value is string {
    if (typeof value !== "string") {
        throw new Error(
            `Invalid domain event: ${field} must be a string`
        );
    }
}

function assertRecord(
    value: unknown,
    field: string
): asserts value is Record<string, unknown> {
    if (
        typeof value !== "object" ||
        value === null ||
        Array.isArray(value)
    ) {
        throw new Error(
            `Invalid domain event: ${field} must be an object`
        );
    }
}

function assertTaskStatus(
    value: unknown
): asserts value is TaskStatus {
    if (
        typeof value !== "string" ||
        !TASK_STATUSES.includes(value as TaskStatus)
    ) {
        throw new Error(
            "Invalid domain event: payload.status is invalid"
        );
    }
}

function assertTaskPriority(
    value: unknown
): asserts value is TaskPriority {
    if (
        typeof value !== "string" ||
        !TASK_PRIORITIES.includes(value as TaskPriority)
    ) {
        throw new Error(
            "Invalid domain event: payload.priority is invalid"
        );
    }
}

function assertProjectStatus(
    value: unknown
): asserts value is ProjectStatus {
    if (
        typeof value !== "string" ||
        !PROJECT_STATUSES.includes(value as ProjectStatus)
    ) {
        throw new Error(
            "Invalid domain event: payload.status is invalid"
        );
    }
}

function assertGoalStatus(
    value: unknown
): asserts value is GoalStatus {
    if (
        typeof value !== "string" ||
        !GOAL_STATUSES.includes(value as GoalStatus)
    ) {
        throw new Error(
            "Invalid domain event: payload.status is invalid"
        );
    }
}

function assertEstimatedDurationSeconds(
    value: unknown
): asserts value is number | null {
    if (
        value !== null &&
        (
            typeof value !== "number" ||
            !Number.isSafeInteger(value) ||
            value <= 0
        )
    ) {
        throw new Error(
            "Invalid domain event: payload.estimatedDurationSeconds must be null or a positive safe integer"
        );
    }
}

function assertDueDate(
    value: unknown
): asserts value is string | null {
    if (value === null) {
        return;
    }

    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        throw new Error(
            "Invalid domain event: payload.dueDate must be null or a valid YYYY-MM-DD date"
        );
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    if (
        !Number.isFinite(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
    ) {
        throw new Error(
            "Invalid domain event: payload.dueDate must be a valid calendar date"
        );
    }
}

function assertTargetDate(
    value: unknown
): asserts value is string | null {
    if (value === null) {
        return;
    }

    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        throw new Error(
            "Invalid domain event: payload.targetDate must be null or a valid YYYY-MM-DD date"
        );
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    if (
        !Number.isFinite(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
    ) {
        throw new Error(
            "Invalid domain event: payload.targetDate must be a valid calendar date"
        );
    }
}

function assertOccurredAt(value: Date): string {
    if (
        !(value instanceof Date) ||
        !Number.isFinite(value.getTime())
    ) {
        throw new Error(
            "Invalid domain event: occurredAt is invalid"
        );
    }

    return value.toISOString();
}

function assertCanonicalDate(
    value: unknown
): asserts value is string {
    assertNonEmptyString(value, "occurredAt");

    const date = new Date(value);

    if (
        !Number.isFinite(date.getTime()) ||
        date.toISOString() !== value
    ) {
        throw new Error(
            "Invalid domain event: occurredAt must be a canonical ISO date"
        );
    }
}

function createEnvelope(
    event: DomainEvent,
    payload: Record<string, unknown>
): SerializedDomainEvent {
    assertNonEmptyString(event.eventId, "eventId");
    assertNonEmptyString(event.aggregateId, "aggregateId");
    assertNonEmptyString(event.eventType, "eventType");

    if (event.version !== SUPPORTED_EVENT_VERSION) {
        throw new Error(
            `Unsupported domain event version: ${event.version}`
        );
    }

    return {
        eventId: event.eventId,
        eventType: event.eventType,
        aggregateId: event.aggregateId,
        occurredAt: assertOccurredAt(event.occurredAt),
        version: event.version,
        payload
    };
}

/**
 * Converts a domain event into a plain serializable envelope.
 *
 * Only explicitly supported event classes can be serialized.
 */
export function serializeDomainEvent(
    event: DomainEvent
): SerializedDomainEvent {
    if (event instanceof TaskCreatedEvent) {
        return createEnvelope(event, {
            title: event.title,
            estimatedDurationSeconds: event.estimatedDurationSeconds,
            priority: event.priority,
            dueDate: event.dueDate
        });
    }

    if (event instanceof TaskUpdatedEvent) {
        return createEnvelope(event, {
            title: event.title,
            description: event.description,
            status: event.status,
            estimatedDurationSeconds: event.estimatedDurationSeconds,
            priority: event.priority,
            dueDate: event.dueDate
        });
    }

    if (event instanceof TaskDeletedEvent) {
        return createEnvelope(event, {
            title: event.title
        });
    }

    if (event instanceof ProjectCreatedEvent) {
        return createEnvelope(event, {
            title: event.title
        });
    }

    if (event instanceof ProjectUpdatedEvent) {
        return createEnvelope(event, {
            title: event.title,
            description: event.description ?? null,
            status: event.status
        });
    }

    if (event instanceof ProjectDeletedEvent) {
        return createEnvelope(event, {
            title: event.title
        });
    }

    if (event instanceof GoalCreatedEvent) {
        return createEnvelope(event, {
            title: event.title,
            description: event.description,
            status: event.status,
            targetDate: event.targetDate
        });
    }

    if (event instanceof GoalUpdatedEvent) {
        return createEnvelope(event, {
            title: event.title,
            description: event.description,
            status: event.status,
            targetDate: event.targetDate
        });
    }

    if (event instanceof GoalDeletedEvent) {
        return createEnvelope(event, {
            title: event.title
        });
    }

    if (event instanceof RelationCreatedEvent) {
        return createEnvelope(event, {
            sourceId: event.sourceId,
            targetId: event.targetId,
            type: event.type
        });
    }

    if (event instanceof RelationDeletedEvent) {
        return createEnvelope(event, {
            sourceId: event.sourceId,
            targetId: event.targetId,
            type: event.type
        });
    }

    throw new Error(
        `Unsupported domain event: ${event.eventType}`
    );
}

/**
 * Restores a concrete domain event from untrusted serialized data.
 *
 * Missing task fields are assigned their default values for compatibility
 * with previously persisted events.
 */
export function deserializeDomainEvent(
    input: unknown
): DomainEvent {
    assertRecord(input, "event");

    assertNonEmptyString(input.eventId, "eventId");
    assertNonEmptyString(input.eventType, "eventType");
    assertNonEmptyString(input.aggregateId, "aggregateId");
    assertCanonicalDate(input.occurredAt);

    if (
        typeof input.version !== "number" ||
        !Number.isInteger(input.version) ||
        input.version !== SUPPORTED_EVENT_VERSION
    ) {
        throw new Error(
            `Unsupported domain event version: ${String(input.version)}`
        );
    }

    assertRecord(input.payload, "payload");

    const commonProps = {
        eventId: input.eventId,
        aggregateId: toEntityId(input.aggregateId) as EntityId,
        occurredAt: new Date(input.occurredAt)
    };

    const payload = input.payload;

    switch (input.eventType) {
        case "task.created": {
            assertString(payload.title, "payload.title");

            const estimatedDurationSeconds =
                payload.estimatedDurationSeconds === undefined
                    ? null
                    : payload.estimatedDurationSeconds;

            const priority =
                payload.priority === undefined
                    ? "medium"
                    : payload.priority;

            const dueDate =
                payload.dueDate === undefined
                    ? null
                    : payload.dueDate;

            assertEstimatedDurationSeconds(
                estimatedDurationSeconds
            );
            assertTaskPriority(priority);
            assertDueDate(dueDate);

            return new TaskCreatedEvent({
                ...commonProps,
                title: payload.title,
                estimatedDurationSeconds,
                priority,
                dueDate
            });
        }

        case "task.updated": {
            assertString(payload.title, "payload.title");
            assertString(payload.description, "payload.description");
            assertTaskStatus(payload.status);

            const estimatedDurationSeconds =
                payload.estimatedDurationSeconds === undefined
                    ? null
                    : payload.estimatedDurationSeconds;

            const priority =
                payload.priority === undefined
                    ? "medium"
                    : payload.priority;

            const dueDate =
                payload.dueDate === undefined
                    ? null
                    : payload.dueDate;

            assertEstimatedDurationSeconds(
                estimatedDurationSeconds
            );
            assertTaskPriority(priority);
            assertDueDate(dueDate);

            return new TaskUpdatedEvent({
                ...commonProps,
                title: payload.title,
                description: payload.description,
                status: payload.status,
                estimatedDurationSeconds,
                priority,
                dueDate
            });
        }

        case "task.deleted": {
            assertString(payload.title, "payload.title");

            return new TaskDeletedEvent({
                ...commonProps,
                title: payload.title
            });
        }

        case "project.created": {
            assertString(payload.title, "payload.title");

            return new ProjectCreatedEvent({
                ...commonProps,
                title: payload.title
            });
        }

        case "project.updated": {
            assertString(payload.title, "payload.title");

            const description =
                payload.description === null
                    ? undefined
                    : payload.description;

            if (description !== undefined) {
                assertString(
                    description,
                    "payload.description"
                );
            }

            assertProjectStatus(payload.status);

            return new ProjectUpdatedEvent({
                ...commonProps,
                title: payload.title,
                description,
                status: payload.status
            });
        }

        case "project.deleted": {
            assertString(payload.title, "payload.title");

            return new ProjectDeletedEvent({
                ...commonProps,
                title: payload.title
            });
        }

        case "goal.created": {
            assertString(payload.title, "payload.title");
            assertString(payload.description, "payload.description");
            assertGoalStatus(payload.status);
            assertTargetDate(payload.targetDate);

            return new GoalCreatedEvent({
                ...commonProps,
                title: payload.title,
                description: payload.description,
                status: payload.status,
                targetDate: payload.targetDate
            });
        }

        case "goal.updated": {
            assertString(payload.title, "payload.title");
            assertString(payload.description, "payload.description");
            assertGoalStatus(payload.status);
            assertTargetDate(payload.targetDate);

            return new GoalUpdatedEvent({
                ...commonProps,
                title: payload.title,
                description: payload.description,
                status: payload.status,
                targetDate: payload.targetDate
            });
        }

        case "goal.deleted": {
            assertString(payload.title, "payload.title");

            return new GoalDeletedEvent({
                ...commonProps,
                title: payload.title
            });
        }

        case "relation.created": {
            assertNonEmptyString(
                payload.sourceId,
                "payload.sourceId"
            );
            assertNonEmptyString(
                payload.targetId,
                "payload.targetId"
            );
            assertNonEmptyString(
                payload.type,
                "payload.type"
            );

            return new RelationCreatedEvent({
                ...commonProps,
                sourceId: toEntityId(payload.sourceId),
                targetId: toEntityId(payload.targetId),
                type: payload.type
            });
        }

        case "relation.deleted": {
            assertNonEmptyString(
                payload.sourceId,
                "payload.sourceId"
            );
            assertNonEmptyString(
                payload.targetId,
                "payload.targetId"
            );
            assertNonEmptyString(
                payload.type,
                "payload.type"
            );

            return new RelationDeletedEvent({
                ...commonProps,
                sourceId: payload.sourceId,
                targetId: payload.targetId,
                type: payload.type
            });
        }

        default:
            throw new Error(
                `Unknown domain event type: ${input.eventType}`
            );
    }
}