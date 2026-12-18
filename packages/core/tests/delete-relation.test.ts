import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    DeleteRelation,
    FixedClock,
    Relation,
    RelationDeletedEvent,
    NotFoundError,
    toEntityId,
    serializeDomainEvent
} from "../src/index.js";

import type {
    RelationRepository,
    UnitOfWork,
    IdGenerator,
    Clock,
    OutboxRepository
} from "../src/index.js";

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
    let clock: Clock;
    let idGenerator: IdGenerator;
    let outboxRepository: OutboxRepository;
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
            save: vi.fn(async () => {}),
            delete: vi.fn(async () => {}),
            deleteByEntityId: vi.fn(async () => {}),
            exists: vi.fn(async () => false)
        };

        unitOfWork = {
            execute: vi.fn(async (operation) => operation())
        };

        clock = new FixedClock(now);

        idGenerator = {
            generate: vi.fn(() => eventId)
        };

        outboxRepository = {
            enqueue: vi.fn(async () => {}),
            findPending: vi.fn(async () => []),
            markAsProcessed: vi.fn(async () => {}),
            recordFailure: vi.fn(async () => {})
        };

        useCase = new DeleteRelation(
            relationRepository,
            unitOfWork,
            clock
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

    it("should enqueue RelationDeletedEvent inside the unit of work", async () => {
        const eventUseCase = new DeleteRelation(
            relationRepository,
            unitOfWork,
            clock,
            idGenerator,
            outboxRepository
        );

        await eventUseCase.execute({ id: relationId });

        expect(outboxRepository.enqueue).toHaveBeenCalledOnce();

        const enqueueMock = vi.mocked(outboxRepository.enqueue);
        const deleteMock = vi.mocked(relationRepository.delete);

        expect(deleteMock.mock.invocationCallOrder[0])
            .toBeLessThan(enqueueMock.mock.invocationCallOrder[0]);

        expect(unitOfWork.execute).toHaveBeenCalledOnce();
    });

    it("should enqueue a serialized event with correct data", async () => {
        const eventUseCase = new DeleteRelation(
            relationRepository,
            unitOfWork,
            clock,
            idGenerator,
            outboxRepository
        );

        await eventUseCase.execute({ id: relationId });

        const event = vi.mocked(outboxRepository.enqueue)
            .mock.calls[0][0];

        expect(event).toEqual({
            eventId,
            eventType: "relation.deleted",
            aggregateId: relationId,
            occurredAt: now.toISOString(),
            version: 1,
            payload: {
                sourceId,
                targetId,
                type: "depends_on"
            }
        });
    });

    it("should generate an event ID when enqueuing the event", async () => {
        const eventUseCase = new DeleteRelation(
            relationRepository,
            unitOfWork,
            clock,
            idGenerator,
            outboxRepository
        );

        await eventUseCase.execute({ id: relationId });

        expect(idGenerator.generate).toHaveBeenCalledOnce();
    });

    it("should not enqueue an event when relation does not exist", async () => {
        foundRelation = null;

        const eventUseCase = new DeleteRelation(
            relationRepository,
            unitOfWork,
            clock,
            idGenerator,
            outboxRepository
        );

        await expect(
            eventUseCase.execute({ id: relationId })
        ).rejects.toBeInstanceOf(NotFoundError);

        expect(outboxRepository.enqueue).not.toHaveBeenCalled();
    });

    it("should not enqueue an event when deletion fails", async () => {
        vi.mocked(relationRepository.delete).mockRejectedValueOnce(
            new Error("Database error")
        );

        const eventUseCase = new DeleteRelation(
            relationRepository,
            unitOfWork,
            clock,
            idGenerator,
            outboxRepository
        );

        await expect(
            eventUseCase.execute({ id: relationId })
        ).rejects.toThrow("Database error");

        expect(outboxRepository.enqueue).not.toHaveBeenCalled();
    });

    it("should propagate OutboxRepository errors", async () => {
        vi.mocked(outboxRepository.enqueue).mockRejectedValueOnce(
            new Error("Outbox error")
        );

        const eventUseCase = new DeleteRelation(
            relationRepository,
            unitOfWork,
            clock,
            idGenerator,
            outboxRepository
        );

        await expect(
            eventUseCase.execute({ id: relationId })
        ).rejects.toThrow("Outbox error");
    });

    it("should require an IdGenerator when OutboxRepository is provided", async () => {
        const eventUseCase = new DeleteRelation(
            relationRepository,
            unitOfWork,
            clock,
            undefined,
            outboxRepository
        );

        await expect(
            eventUseCase.execute({ id: relationId })
        ).rejects.toThrow(
            "IdGenerator is required when OutboxRepository is provided"
        );

        expect(unitOfWork.execute).not.toHaveBeenCalled();
        expect(relationRepository.delete).not.toHaveBeenCalled();
    });

    it("should not enqueue an event when no OutboxRepository is provided", async () => {
        await useCase.execute({ id: relationId });

        expect(relationRepository.delete).toHaveBeenCalledWith(relationId);
    });
});
