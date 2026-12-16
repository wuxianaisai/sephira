import { describe, it, expect, vi } from "vitest";

import {
    ListRelations,
    Relation
} from "../src/index.js";

import type {
    RelationRepository,
    EntityId,
    RelationFilters
} from "../src/index.js";

describe("ListRelations", () => {
    function createTestEnvironment() {
        const relations = [
            new Relation({
                id: "relation-1" as EntityId,
                sourceId: "task-1" as EntityId,
                targetId: "project-1" as EntityId,
                type: "belongs_to",
                createdAt: new Date("2026-01-01T10:00:00.000Z")
            }),
            new Relation({
                id: "relation-2" as EntityId,
                sourceId: "task-2" as EntityId,
                targetId: "task-1" as EntityId,
                type: "depends_on",
                createdAt: new Date("2026-01-01T11:00:00.000Z")
            })
        ];

        const repository: RelationRepository = {
            findById: vi.fn(async () => null),
            findAll: vi.fn(async () => relations),
            findBySourceId: vi.fn(async () => []),
            findByTargetId: vi.fn(async () => []),
            findByEntityId: vi.fn(async () => []),
            findByType: vi.fn(async () => []),
            findMatching: vi.fn(async (filters: RelationFilters) => {
                return relations.filter((relation) => {
                    if (
                        filters.entityId !== undefined &&
                        relation.sourceId !== filters.entityId &&
                        relation.targetId !== filters.entityId
                    ) {
                        return false;
                    }

                    if (
                        filters.sourceId !== undefined &&
                        relation.sourceId !== filters.sourceId
                    ) {
                        return false;
                    }

                    if (
                        filters.targetId !== undefined &&
                        relation.targetId !== filters.targetId
                    ) {
                        return false;
                    }

                    if (
                        filters.type !== undefined &&
                        relation.type !== filters.type.trim()
                    ) {
                        return false;
                    }

                    return true;
                });
            }),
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

    it("passes source ID filter to repository", async () => {
        const { useCase, repository } = createTestEnvironment();

        const filters = {
            sourceId: "task-1" as EntityId
        };

        await useCase.execute(filters);

        expect(repository.findMatching).toHaveBeenCalledWith(filters);
    });

    it("passes target ID filter to repository", async () => {
        const { useCase, repository } = createTestEnvironment();

        const filters = {
            targetId: "task-1" as EntityId
        };

        await useCase.execute(filters);

        expect(repository.findMatching).toHaveBeenCalledWith(filters);
    });

    it("passes entity ID filter to repository", async () => {
        const { useCase, repository } = createTestEnvironment();

        const filters = {
            entityId: "task-1" as EntityId
        };

        await useCase.execute(filters);

        expect(repository.findMatching).toHaveBeenCalledWith(filters);
    });

    it("passes relation type filter to repository", async () => {
        const { useCase, repository } = createTestEnvironment();

        const filters = {
            type: "depends_on"
        };

        await useCase.execute(filters);

        expect(repository.findMatching).toHaveBeenCalledWith(filters);
    });

    it("applies multiple filters simultaneously", async () => {
        const { useCase, repository, relations } = createTestEnvironment();

        const filters = {
            entityId: "task-1" as EntityId,
            type: "depends_on"
        };

        const result = await useCase.execute(filters);

        expect(repository.findMatching).toHaveBeenCalledWith(filters);
        expect(result).toEqual([relations[1]]);
    });

    it("supports all filters simultaneously", async () => {
        const { useCase, repository } = createTestEnvironment();

        const filters = {
            entityId: "task-1" as EntityId,
            sourceId: "task-2" as EntityId,
            targetId: "task-1" as EntityId,
            type: "depends_on"
        };

        await useCase.execute(filters);

        expect(repository.findMatching).toHaveBeenCalledWith(filters);
        expect(repository.findMatching).toHaveBeenCalledOnce();
    });
});
