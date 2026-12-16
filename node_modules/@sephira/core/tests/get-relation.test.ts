import { describe, it, expect, vi } from "vitest";
import {
    GetRelation,
    Relation,
    NotFoundError
} from "../src/index.js";
import type {
    RelationRepository,
    EntityId
} from "../src/index.js";

describe("GetRelation", () => {
    const relationId = "relation-1" as EntityId;

    function createTestEnvironment() {
        const relation = new Relation({
            id: relationId,
            sourceId: "task-1" as EntityId,
            targetId: "project-1" as EntityId,
            type: "belongs_to",
            createdAt: new Date()
        });

        const repository: RelationRepository = {
            findById: vi.fn(async (id) =>
                id === relationId ? relation : null
            ),
            findAll: vi.fn(async () => [relation]),
            findBySourceId: vi.fn(async () => [relation]),
            findByTargetId: vi.fn(async () => [relation]),
            findByEntityId: vi.fn(async () => [relation]),
            findByType: vi.fn(async () => [relation]),
            save: vi.fn(async () => { }),
            delete: vi.fn(async () => { }),
            deleteByEntityId: vi.fn(async () => { }),
            exists: vi.fn(async () => true)
        };

        return {
            useCase: new GetRelation(repository),
            repository,
            relation
        };
    }

    it("returns an existing relation", async () => {
        const { useCase, relation } = createTestEnvironment();

        const result = await useCase.execute({ id: relationId });

        expect(result).toBe(relation);
    });

    it("searches by the provided ID", async () => {
        const { useCase, repository } = createTestEnvironment();

        await useCase.execute({ id: relationId });

        expect(repository.findById).toHaveBeenCalledWith(relationId);
    });

    it("throws when the relation does not exist", async () => {
        const { useCase } = createTestEnvironment();

        await expect(
            useCase.execute({ id: "missing" as EntityId })
        ).rejects.toBeInstanceOf(NotFoundError);
    });
});