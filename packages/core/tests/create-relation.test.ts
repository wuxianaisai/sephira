import { describe, it, expect, vi } from "vitest";
import {
    CreateRelation,
    FixedClock,
    ValidationError,
    RelationCreatedEvent
} from "../src/index.js";

import type {
    Relation,
    RelationRepository,
    UnitOfWork,
    IdGenerator,
    EntityId,
    EventBus,
    DomainEvent
} from "../src/index.js";

describe("CreateRelation", () => {
    const now = new Date("2026-12-16T10:00:00.000Z");
    const relationId = "relation-1" as EntityId;

    function createTestEnvironment(eventBus?: EventBus) {
        const relations: Relation[] = [];

        const repository: RelationRepository = {
            findById: vi.fn(async () => null),
            findAll: vi.fn(async () => relations),
            findBySourceId: vi.fn(async () => relations),
            findByTargetId: vi.fn(async () => relations),
            findByEntityId: vi.fn(async () => relations),
            findByType: vi.fn(async () => relations),
            findMatching: vi.fn(async () => []),
            save: vi.fn(async (relation) => {
                relations.push(relation);
            }),
            delete: vi.fn(async () => { }),
            deleteByEntityId: vi.fn(async () => { }),
            exists: vi.fn(async () => false)
        };

        const unitOfWork: UnitOfWork = {
            execute: vi.fn(async (operation) => operation())
        };

        const idGenerator: IdGenerator = {
            generate: vi.fn()
                .mockReturnValueOnce(relationId)
                .mockReturnValueOnce("event-1" as EntityId)
        };

        const useCase = new CreateRelation(
            repository,
            unitOfWork,
            idGenerator,
            new FixedClock(now),
            eventBus
        );

        return {
            useCase,
            repository,
            unitOfWork,
            idGenerator,
            relations
        };
    }

    it("creates and saves a relation", async () => {
        const { useCase, relations } = createTestEnvironment();

        const relation = await useCase.execute({
            sourceId: "task-1" as EntityId,
            targetId: "project-1" as EntityId,
            type: "belongs_to"
        });

        expect(relation.id).toBe(relationId);
        expect(relation.sourceId).toBe("task-1");
        expect(relation.targetId).toBe("project-1");
        expect(relation.type).toBe("belongs_to");
        expect(relation.createdAt).toEqual(now);
        expect(relations).toHaveLength(1);
    });

    it("publishes RelationCreatedEvent after successful persistence", async () => {
        const publishedEvents: DomainEvent[] = [];

        const eventBus: EventBus = {
            publish: vi.fn(async (event) => {
                publishedEvents.push(event);
            }),
            subscribe: vi.fn(() => () => { })
        };

        const { useCase, repository } = createTestEnvironment(eventBus);

        await useCase.execute({
            sourceId: "task-1" as EntityId,
            targetId: "project-1" as EntityId,
            type: "belongs_to"
        });

        expect(eventBus.publish).toHaveBeenCalledOnce();
        expect(publishedEvents).toHaveLength(1);
        expect(publishedEvents[0]).toBeInstanceOf(RelationCreatedEvent);

        const saveMock = vi.mocked(repository.save);
        const publishMock = vi.mocked(eventBus.publish);

        expect(saveMock.mock.invocationCallOrder[0])
            .toBeLessThan(publishMock.mock.invocationCallOrder[0]);
    });

    it("publishes an event with correct data", async () => {
        const publishedEvents: DomainEvent[] = [];

        const eventBus: EventBus = {
            publish: vi.fn(async (event) => {
                publishedEvents.push(event);
            }),
            subscribe: vi.fn(() => () => { })
        };

        const { useCase } = createTestEnvironment(eventBus);

        await useCase.execute({
            sourceId: "task-1" as EntityId,
            targetId: "project-1" as EntityId,
            type: "belongs_to"
        });

        const event = publishedEvents[0] as RelationCreatedEvent;

        expect(event.eventId).toBe("event-1");
        expect(event.aggregateId).toBe(relationId);
        expect(event.occurredAt).toEqual(now);
        expect(event.sourceId).toBe("task-1");
        expect(event.targetId).toBe("project-1");
        expect(event.type).toBe("belongs_to");
    });

    it("does not publish an event when persistence fails", async () => {
        const eventBus: EventBus = {
            publish: vi.fn(async () => { }),
            subscribe: vi.fn(() => () => { })
        };

        const { useCase, repository } = createTestEnvironment(eventBus);

        vi.mocked(repository.save).mockRejectedValueOnce(
            new Error("Database error")
        );

        await expect(
            useCase.execute({
                sourceId: "task-1" as EntityId,
                targetId: "project-1" as EntityId,
                type: "belongs_to"
            })
        ).rejects.toThrow("Database error");

        expect(eventBus.publish).not.toHaveBeenCalled();
    });

    it("generates a new ID", async () => {
        const { useCase, idGenerator } = createTestEnvironment();

        await useCase.execute({
            sourceId: "task-1" as EntityId,
            targetId: "project-1" as EntityId,
            type: "belongs_to"
        });

        expect(idGenerator.generate).toHaveBeenCalledOnce();
    });

    it("executes inside UnitOfWork", async () => {
        const { useCase, unitOfWork } = createTestEnvironment();

        await useCase.execute({
            sourceId: "task-1" as EntityId,
            targetId: "project-1" as EntityId,
            type: "belongs_to"
        });

        expect(unitOfWork.execute).toHaveBeenCalledOnce();
    });

    it("rejects an empty source ID", async () => {
        const { useCase } = createTestEnvironment();

        await expect(
            useCase.execute({
                sourceId: " " as EntityId,
                targetId: "project-1" as EntityId,
                type: "belongs_to"
            })
        ).rejects.toBeInstanceOf(ValidationError);
    });

    it("rejects an empty target ID", async () => {
        const { useCase } = createTestEnvironment();

        await expect(
            useCase.execute({
                sourceId: "task-1" as EntityId,
                targetId: " " as EntityId,
                type: "belongs_to"
            })
        ).rejects.toBeInstanceOf(ValidationError);
    });

    it("rejects an empty relation type", async () => {
        const { useCase } = createTestEnvironment();

        await expect(
            useCase.execute({
                sourceId: "task-1" as EntityId,
                targetId: "project-1" as EntityId,
                type: " "
            })
        ).rejects.toBeInstanceOf(ValidationError);
    });

    it("rejects self-relations", async () => {
        const { useCase } = createTestEnvironment();

        await expect(
            useCase.execute({
                sourceId: "task-1" as EntityId,
                targetId: "task-1" as EntityId,
                type: "depends_on"
            })
        ).rejects.toBeInstanceOf(ValidationError);
    });

    it("propagates repository errors", async () => {
        const { useCase, repository } = createTestEnvironment();

        vi.mocked(repository.save).mockRejectedValueOnce(
            new Error("Database error")
        );

        await expect(
            useCase.execute({
                sourceId: "task-1" as EntityId,
                targetId: "project-1" as EntityId,
                type: "belongs_to"
            })
        ).rejects.toThrow("Database error");
    });
});