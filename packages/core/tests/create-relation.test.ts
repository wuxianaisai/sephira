import { describe, it, expect, vi } from "vitest";

import {
    CreateRelation,
    FixedClock,
    ValidationError
} from "../src/index.js";

import type {
    Relation,
    RelationRepository,
    UnitOfWork,
    IdGenerator,
    EntityId
} from "../src/index.js";

import type {
    OutboxRepository
} from "../src/application/ports/outbox-repository.js";

import type {
    SerializedDomainEvent
} from "../src/domain/events/serialized-domain-event.js";

describe("CreateRelation", () => {
    const now = new Date("2026-12-16T10:00:00.000Z");
    const relationId = "relation-1" as EntityId;

    function createTestEnvironment() {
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

            delete: vi.fn(async () => {}),
            deleteByEntityId: vi.fn(async () => {}),
            exists: vi.fn(async () => false)
        };

        const unitOfWork: UnitOfWork = {
            execute: vi.fn(async (operation) => operation())
        };

        const idGenerator: IdGenerator = {
            generate: vi.fn(() => relationId)
        };

        const useCase = new CreateRelation(
            repository,
            unitOfWork,
            idGenerator,
            new FixedClock(now)
        );

        return {
            useCase,
            repository,
            unitOfWork,
            idGenerator,
            relations
        };
    }

    function createOutboxRepository() {
        const enqueue = vi.fn(
            async (_event: SerializedDomainEvent): Promise<void> => {}
        );

        const outboxRepository = {
            enqueue,
            findPending: vi.fn(async () => []),
            markAsProcessed: vi.fn(async () => {}),
            recordFailure: vi.fn(async () => {})
        } satisfies OutboxRepository;

        return {
            outboxRepository,
            enqueue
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
        expect(relations[0]).toBe(relation);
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

    it("enqueues RelationCreatedEvent after saving the relation", async () => {
        const {
            repository,
            unitOfWork,
            relations
        } = createTestEnvironment();

        const { outboxRepository, enqueue } =
            createOutboxRepository();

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
            outboxRepository
        );

        const relation = await useCase.execute({
            sourceId: "task-1" as EntityId,
            targetId: "project-1" as EntityId,
            type: "belongs_to"
        });

        expect(relations).toHaveLength(1);
        expect(enqueue).toHaveBeenCalledOnce();

        const event = enqueue.mock.calls[0]![0];

        expect(event.eventType).toBe("relation.created");
        expect(event.eventId).toBe("event-1");
        expect(event.aggregateId).toBe(relation.id);
        expect(event.occurredAt).toBe(now.toISOString());

        expect(event.payload).toEqual({
            sourceId: "task-1",
            targetId: "project-1",
            type: "belongs_to"
        });

        expect(unitOfWork.execute).toHaveBeenCalledOnce();
    });

    it("does not enqueue an event when saving fails", async () => {
        const {
            repository,
            unitOfWork,
            relations
        } = createTestEnvironment();

        const { outboxRepository, enqueue } =
            createOutboxRepository();

        vi.mocked(repository.save).mockRejectedValueOnce(
            new Error("Database error")
        );

        const useCase = new CreateRelation(
            repository,
            unitOfWork,
            {
                generate: vi.fn().mockReturnValue(relationId)
            },
            new FixedClock(now),
            outboxRepository
        );

        await expect(
            useCase.execute({
                sourceId: "task-1" as EntityId,
                targetId: "project-1" as EntityId,
                type: "belongs_to"
            })
        ).rejects.toThrow("Database error");

        expect(enqueue).not.toHaveBeenCalled();
        expect(relations).toHaveLength(0);
    });

    it("propagates Outbox errors", async () => {
        const {
            repository,
            unitOfWork,
            relations
        } = createTestEnvironment();

        const { outboxRepository } =
            createOutboxRepository();

        vi.mocked(outboxRepository.enqueue).mockRejectedValueOnce(
            new Error("Outbox error")
        );

        const useCase = new CreateRelation(
            repository,
            unitOfWork,
            {
                generate: vi.fn()
                    .mockReturnValueOnce(relationId)
                    .mockReturnValueOnce("event-1" as EntityId)
            },
            new FixedClock(now),
            outboxRepository
        );

        await expect(
            useCase.execute({
                sourceId: "task-1" as EntityId,
                targetId: "project-1" as EntityId,
                type: "belongs_to"
            })
        ).rejects.toThrow("Outbox error");

        expect(relations).toHaveLength(1);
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
