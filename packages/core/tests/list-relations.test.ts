import { describe, it, expect, vi } from "vitest";
import {
    ListRelations,
    Relation
} from "../src/index.js";
import type {
    RelationRepository,
    EntityId
} from "../src/index.js";

describe("ListRelations", () => {
    function createTestEnvironment() {
        const relations = [
            new Relation({
                id: "relation-1" as EntityId,
                sourceId: "task-1" as EntityId,
                targetId: "project-1" as EntityId,
                type: "belongs_to",
                createdAt: new Date()
            }),
            new Relation({
                id: "relation-2" as EntityId,
                sourceId: "task-2" as EntityId,
                targetId: "task-1" as EntityId,
                type: "depends_on",
                createdAt: new Date()
            })
        ];

        const repository: RelationRepository = {
            findById: vi.fn(async () => null),
            findAll: vi.fn(async () => relations),
            findBySourceId: vi.fn(async (id) =>
                relations.filter((item) => item.sourceId === id)
            ),
            findByTargetId: vi.fn(async (id) =>
                relations.filter((item) => item.targetId === id)
            ),
            findByEntityId: vi.fn(async (id) =>
                relations.filter(
                    (item) => item.sourceId === id || item.targetId === id
                )
            ),
            findByType: vi.fn(async (type) =>
                relations.filter((item) => item.type === type)
            ),
            save: vi.fn(async () => { }),
            delete: vi.fn(async () => { }),
            deleteByEntityId: vi.fn(async () => { }),
            exists: vi.fn(async () => false)
        };

        return {
            useCase: new ListRelations(repository),
            repository,
            relations
        };
    }

    it("returns all relations without filters", async () => {
        const { useCase, relations } = createTestEnvironment();

        expect(await useCase.execute()).toEqual(relations);
    });

    it("filters by source ID", async () => {
        const { useCase, repository, relations } = createTestEnvironment();

        const result = await useCase.execute({
            sourceId: "task-1" as EntityId
        });

        expect(repository.findBySourceId).toHaveBeenCalledWith("task-1");
        expect(result).toEqual([relations[0]]);
    });

    it("filters by target ID", async () => {
        const { useCase, repository, relations } = createTestEnvironment();

        const result = await useCase.execute({
            targetId: "task-1" as EntityId
        });

        expect(repository.findByTargetId).toHaveBeenCalledWith("task-1");
        expect(result).toEqual([relations[1]]);
    });

    it("filters by entity ID in either direction", async () => {
        const { useCase, repository, relations } = createTestEnvironment();

        const result = await useCase.execute({
            entityId: "task-1" as EntityId
        });

        expect(repository.findByEntityId).toHaveBeenCalledWith("task-1");
        expect(result).toEqual(relations);
    });

    it("filters by relation type", async () => {
        const { useCase, repository, relations } = createTestEnvironment();

        const result = await useCase.execute({
            type: "depends_on"
        });

        expect(repository.findByType).toHaveBeenCalledWith("depends_on");
        expect(result).toEqual([relations[1]]);
    });

    it("prioritizes entityId when multiple filters are provided", async () => {
        const { useCase, repository } = createTestEnvironment();

        await useCase.execute({
            entityId: "task-1" as EntityId,
            sourceId: "task-2" as EntityId,
            type: "depends_on"
        });

        expect(repository.findByEntityId).toHaveBeenCalledOnce();
        expect(repository.findBySourceId).not.toHaveBeenCalled();
        expect(repository.findByType).not.toHaveBeenCalled();
    });
});