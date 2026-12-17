import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it
} from "vitest";

import { Relation, toEntityId } from "@sephira/core";
import type { EntityId } from "@sephira/core";

import { SqliteDatabase } from "../src/database/sqlite-database.js";
import { MigrationRunner } from "../src/migrations/migration-runner.js";
import { defaultMigrations } from "../src/migrations/index.js";
import { SqliteRelationRepository } from "../src/repositories/sqlite-relation-repository.js";

describe("SqliteRelationRepository", () => {
    let database: SqliteDatabase;
    let repository: SqliteRelationRepository;

    const now = new Date("2026-01-01T10:00:00.000Z");

    const entityIds = [
        "entity-1",
        "entity-2",
        "entity-3"
    ].map(toEntityId);

    function createRelation(
        id: string,
        sourceId: EntityId,
        targetId: EntityId,
        type = "depends_on"
    ): Relation {
        return new Relation({
            id: toEntityId(id),
            sourceId,
            targetId,
            type,
            createdAt: now
        });
    }

    beforeEach(async () => {
        database = new SqliteDatabase();
        await database.initialize();

        new MigrationRunner(
            database.connection,
            defaultMigrations
        ).run();

        repository = new SqliteRelationRepository(
            database.connection
        );

        for (const id of entityIds) {
            database.connection.run(
                `INSERT INTO entities (
                    id,
                    type,
                    data,
                    created_at,
                    updated_at
                ) VALUES (?, ?, ?, ?, ?)`,
                [
                    id,
                    "task",
                    "{}",
                    now.toISOString(),
                    now.toISOString()
                ]
            );
        }
    });

    afterEach(() => {
        database.close();
    });

    it("should save and restore a relation", async () => {
        const relation = createRelation(
            "relation-1",
            entityIds[0]!,
            entityIds[1]!
        );

        await repository.save(relation);

        const restored = await repository.findById(relation.id);

        expect(restored).toBeInstanceOf(Relation);
        expect(restored?.sourceId).toBe(relation.sourceId);
        expect(restored?.targetId).toBe(relation.targetId);
        expect(restored?.type).toBe("depends_on");
    });

    it("should return all relations", async () => {
        await repository.save(
            createRelation("relation-1", entityIds[0]!, entityIds[1]!)
        );

        await repository.save(
            createRelation("relation-2", entityIds[1]!, entityIds[2]!)
        );

        const relations = await repository.findAll();

        expect(relations).toHaveLength(2);
    });

    it("should filter relations by source ID", async () => {
        await repository.save(
            createRelation("relation-1", entityIds[0]!, entityIds[1]!)
        );

        await repository.save(
            createRelation("relation-2", entityIds[1]!, entityIds[2]!)
        );

        const relations = await repository.findBySourceId(entityIds[0]!);

        expect(relations).toHaveLength(1);
        expect(relations[0]?.id).toBe("relation-1");
    });

    it("should filter relations by target ID", async () => {
        await repository.save(
            createRelation("relation-1", entityIds[0]!, entityIds[1]!)
        );

        await repository.save(
            createRelation("relation-2", entityIds[2]!, entityIds[1]!)
        );

        const relations = await repository.findByTargetId(entityIds[1]!);

        expect(relations).toHaveLength(2);
    });

    it("should find relations connected to an entity", async () => {
        await repository.save(
            createRelation("relation-1", entityIds[0]!, entityIds[1]!)
        );

        await repository.save(
            createRelation("relation-2", entityIds[1]!, entityIds[2]!)
        );

        const relations = await repository.findByEntityId(entityIds[1]!);

        expect(relations).toHaveLength(2);
    });

    it("should filter relations by type", async () => {
        await repository.save(
            createRelation(
                "relation-1",
                entityIds[0]!,
                entityIds[1]!,
                "depends_on"
            )
        );

        await repository.save(
            createRelation(
                "relation-2",
                entityIds[1]!,
                entityIds[2]!,
                "blocks"
            )
        );

        const relations = await repository.findByType("blocks");

        expect(relations).toHaveLength(1);
        expect(relations[0]?.type).toBe("blocks");
    });


    it("should combine entity ID and type filters", async () => {
        await repository.save(
            createRelation("relation-1", entityIds[0]!, entityIds[1]!, "depends_on")
        );

        await repository.save(
            createRelation("relation-2", entityIds[1]!, entityIds[2]!, "blocks")
        );

        await repository.save(
            createRelation("relation-3", entityIds[2]!, entityIds[1]!, "depends_on")
        );

        const relations = await repository.findMatching({
            entityId: entityIds[1]!,
            type: "depends_on"
        });

        expect(relations).toHaveLength(2);
        expect(relations.map((relation) => relation.id)).toEqual([
            "relation-1",
            "relation-3"
        ]);
    });

    it("should combine source ID, target ID and type filters", async () => {
        await repository.save(
            createRelation("relation-1", entityIds[0]!, entityIds[1]!, "depends_on")
        );

        await repository.save(
            createRelation("relation-2", entityIds[0]!, entityIds[1]!, "blocks")
        );

        await repository.save(
            createRelation("relation-3", entityIds[1]!, entityIds[0]!, "depends_on")
        );

        const relations = await repository.findMatching({
            sourceId: entityIds[0]!,
            targetId: entityIds[1]!,
            type: "depends_on"
        });

        expect(relations).toHaveLength(1);
        expect(relations[0]?.id).toBe("relation-1");
    });

    it("should apply all four filters simultaneously", async () => {
        await repository.save(
            createRelation("relation-1", entityIds[0]!, entityIds[1]!, "depends_on")
        );

        await repository.save(
            createRelation("relation-2", entityIds[0]!, entityIds[1]!, "blocks")
        );

        const relations = await repository.findMatching({
            entityId: entityIds[1]!,
            sourceId: entityIds[0]!,
            targetId: entityIds[1]!,
            type: "depends_on"
        });

        expect(relations).toHaveLength(1);
        expect(relations[0]?.id).toBe("relation-1");
    });

    it("should return all relations when filters are empty", async () => {
        await repository.save(
            createRelation("relation-1", entityIds[0]!, entityIds[1]!)
        );

        await repository.save(
            createRelation("relation-2", entityIds[1]!, entityIds[2]!, "blocks")
        );

        const relations = await repository.findMatching({});

        expect(relations).toHaveLength(2);
    });

    it("should trim the relation type filter", async () => {
        await repository.save(
            createRelation("relation-1", entityIds[0]!, entityIds[1]!, "blocks")
        );

        const relations = await repository.findMatching({
            type: "  blocks  "
        });

        expect(relations).toHaveLength(1);
        expect(relations[0]?.type).toBe("blocks");
    });

    it("should preserve an existing relation when update references a missing entity", async () => {
        const original = createRelation(
            "relation-update-invalid",
            entityIds[0]!,
            entityIds[1]!
        );

        await repository.save(original);

        const invalidUpdate = createRelation(
            "relation-update-invalid",
            entityIds[0]!,
            toEntityId("missing-entity"),
            "blocks"
        );

        await expect(
            repository.save(invalidUpdate)
        ).rejects.toThrow();

        const restored = await repository.findById(original.id);

        expect(restored).not.toBeNull();
        expect(restored?.sourceId).toBe(original.sourceId);
        expect(restored?.targetId).toBe(original.targetId);
        expect(restored?.type).toBe(original.type);
    });

    it("should preserve createdAt when updating an existing relation", async () => {
        const original = new Relation({
            id: toEntityId("relation-preserve-date"),
            sourceId: entityIds[0]!,
            targetId: entityIds[1]!,
            type: "depends_on",
            createdAt: new Date("2026-01-01T10:00:00.000Z")
        });

        await repository.save(original);

        const updated = new Relation({
            id: original.id,
            sourceId: entityIds[0]!,
            targetId: entityIds[2]!,
            type: "blocks",
            createdAt: new Date("2026-01-05T10:00:00.000Z")
        });

        await repository.save(updated);

        const restored = await repository.findById(original.id);

        expect(restored).not.toBeNull();
        expect(restored?.targetId).toBe(entityIds[2]);
        expect(restored?.type).toBe("blocks");

        expect(restored?.createdAt.toISOString()).toBe(
            "2026-01-01T10:00:00.000Z"
        );
    });

    it("should update an existing relation", async () => {
        const relation = createRelation(
            "relation-1",
            entityIds[0]!,
            entityIds[1]!
        );

        await repository.save(relation);

        const updated = createRelation(
            "relation-1",
            entityIds[0]!,
            entityIds[2]!,
            "blocks"
        );

        await repository.save(updated);

        const restored = await repository.findById(updated.id);

        expect(restored?.targetId).toBe(entityIds[2]);
        expect(restored?.type).toBe("blocks");
        expect(await repository.findAll()).toHaveLength(1);
    });

    it("should delete a relation", async () => {
        const relation = createRelation(
            "relation-1",
            entityIds[0]!,
            entityIds[1]!
        );

        await repository.save(relation);
        await repository.delete(relation.id);

        expect(await repository.findById(relation.id)).toBeNull();
        expect(await repository.exists(relation.id)).toBe(false);
    });

    it("should delete all relations connected to an entity", async () => {
        await repository.save(
            createRelation("relation-1", entityIds[0]!, entityIds[1]!)
        );

        await repository.save(
            createRelation("relation-2", entityIds[1]!, entityIds[2]!)
        );

        await repository.save(
            createRelation("relation-3", entityIds[0]!, entityIds[2]!)
        );

        await repository.deleteByEntityId(entityIds[1]!);

        const remaining = await repository.findAll();

        expect(remaining).toHaveLength(1);
        expect(remaining[0]?.id).toBe("relation-3");
    });

    it("should reject relations with missing entities", async () => {
        const relation = createRelation(
            "relation-1",
            entityIds[0]!,
            toEntityId("missing-entity")
        );

        await expect(repository.save(relation)).rejects.toThrow();
    });

    it("should cascade delete relations when an entity is deleted", async () => {
        const relation = createRelation(
            "relation-1",
            entityIds[0]!,
            entityIds[1]!
        );

        await repository.save(relation);

        database.connection.run(
            "DELETE FROM entities WHERE id = ?",
            [entityIds[0]!]
        );

        expect(await repository.findAll()).toHaveLength(0);
    });

    it("should return false for a missing relation", async () => {
        expect(
            await repository.exists(toEntityId("missing-relation"))
        ).toBe(false);
    });
});
