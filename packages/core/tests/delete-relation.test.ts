import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    DeleteRelation,
    RelationDeletedEvent,
    Relation
} from "../src/index.js";

import type {
    RelationRepository,
    UnitOfWork,
    EventBus,
    DomainEvent,
    IdGenerator,
    Clock
} from "../src/index.js";

import { NotFoundError } from "../src/shared/errors.js";
import { toEntityId } from "../src/shared/identity.js";

describe("DeleteRelation", () => {
    const relationId = toEntityId("relation-1");
    const sourceId = toEntityId("entity-1");
    const targetId = toEntityId("entity-2");
    const eventId = toEntityId("event-1");

    const now = new Date("2026-12-17T10:00:00.000Z");

    const relation = new Relation({
        id: relationId,
        sourceId,
        targetId,
        type: "depends_on",
        createdAt: new Date("2026-01-01T00:00:00.000Z")
    });

    let foundRelation: Relation | null;
    let relationRepository: RelationRepository;
    let unitOfWork: UnitOfWork;
    let useCase: DeleteRelation;

    beforeEach(() => {
        foundRelation = relation;

        relationRepository = {
            findById: vi.fn(async () => foundRelation),
            findAll: vi.fn(async () => []),
            findBySourceId: vi.fn(async () => []),
            findByTargetId: vi.fn(async () => []),
            findByEntityId: vi.fn(async () => []),
            findByType: vi.fn(async () => []),
            findMatching: vi.fn(async () => []),
            save: vi.fn(async () => { }),
            delete: vi.fn(async () => { }),
            deleteByEntityId: vi.fn(async () => { }),
            exists: vi.fn(async () => false)
        };

        unitOfWork = {
            execute: vi.fn(async (operation) => operation())
        };

        useCase = new DeleteRelation(
            relationRepository,
            unitOfWork,
            {
                now: () => new Date(now)
            }
        );
    });

    it("should delete an existing relation", async () => {
        await useCase.execute({ id: relationId });

        expect(relationRepository.findById).toHaveBeenCalledWith(relationId);
        expect(relationRepository.delete).toHaveBeenCalledWith(relationId);
    });

    it("should execute deletion inside a unit of work", async () => {
        await useCase.execute({ id: relationId });

        expect(unitOfWork.execute).toHaveBeenCalledTimes(1);
    });

    it("should throw NotFoundError when relation does not exist", async () => {
        foundRelation = null;

        await expect(
            useCase.execute({ id: relationId })
        ).rejects.toBeInstanceOf(NotFoundError);

        expect(relationRepository.delete).not.toHaveBeenCalled();
    });

    it("should publish RelationDeletedEvent after successful deletion", async () => {
        const publishedEvents: DomainEvent[] = [];

        const eventBus: EventBus = {
            publish: vi.fn(async (event) => {
                publishedEvents.push(event);
            }),
            subscribe: vi.fn(() => () => { })
        };

        const clock: Clock = {
            now: () => new Date(now)
        };

        const idGenerator: IdGenerator = {
            generate: vi.fn(() => eventId)
        };

        const eventUseCase = new DeleteRelation(
            relationRepository,
            unitOfWork,
            clock,
            idGenerator,
            eventBus
        );

        await eventUseCase.execute({ id: relationId });

        expect(eventBus.publish).toHaveBeenCalledOnce();
        expect(publishedEvents).toHaveLength(1);
        expect(publishedEvents[0]).toBeInstanceOf(RelationDeletedEvent);

        const deleteMock = vi.mocked(relationRepository.delete);
        const publishMock = vi.mocked(eventBus.publish);

        expect(deleteMock.mock.invocationCallOrder[0])
            .toBeLessThan(publishMock.mock.invocationCallOrder[0]);
    });

    it("should publish an event with correct data", async () => {
        const publishedEvents: DomainEvent[] = [];

        const eventBus: EventBus = {
            publish: vi.fn(async (event) => {
                publishedEvents.push(event);
            }),
            subscribe: vi.fn(() => () => { })
        };

        const clock: Clock = {
            now: () => new Date(now)
        };

        const idGenerator: IdGenerator = {
            generate: vi.fn(() => eventId)
        };

        const eventUseCase = new DeleteRelation(
            relationRepository,
            unitOfWork,
            clock,
            idGenerator,
            eventBus
        );

        await eventUseCase.execute({ id: relationId });

        const event = publishedEvents[0] as RelationDeletedEvent;

        expect(event.eventId).toBe(eventId);
        expect(event.aggregateId).toBe(relationId);
        expect(event.occurredAt).toEqual(now);
        expect(event.sourceId).toBe(sourceId);
        expect(event.targetId).toBe(targetId);
        expect(event.type).toBe("depends_on");
    });

    it("should not publish an event when relation does not exist", async () => {
        foundRelation = null;

        const eventBus: EventBus = {
            publish: vi.fn(async () => { }),
            subscribe: vi.fn(() => () => { })
        };

        const clock: Clock = {
            now: () => new Date(now)
        };

        const idGenerator: IdGenerator = {
            generate: vi.fn(() => eventId)
        };

        const eventUseCase = new DeleteRelation(
            relationRepository,
            unitOfWork,
            clock,
            idGenerator,
            eventBus
        );

        await expect(
            eventUseCase.execute({ id: relationId })
        ).rejects.toBeInstanceOf(NotFoundError);

        expect(eventBus.publish).not.toHaveBeenCalled();
    });

    it("should not publish an event when deletion fails", async () => {
        const eventBus: EventBus = {
            publish: vi.fn(async () => { }),
            subscribe: vi.fn(() => () => { })
        };

        const clock: Clock = {
            now: () => new Date(now)
        };

        const idGenerator: IdGenerator = {
            generate: vi.fn(() => eventId)
        };

        vi.mocked(relationRepository.delete).mockRejectedValueOnce(
            new Error("Database error")
        );

        const eventUseCase = new DeleteRelation(
            relationRepository,
            unitOfWork,
            clock,
            idGenerator,
            eventBus
        );

        await expect(
            eventUseCase.execute({ id: relationId })
        ).rejects.toThrow("Database error");

        expect(eventBus.publish).not.toHaveBeenCalled();
    });
});