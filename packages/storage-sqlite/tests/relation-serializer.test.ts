import { describe, expect, it } from "vitest";
import { Relation, toEntityId } from "@sephira/core";

import {
    serializeRelation,
    deserializeRelation
} from "../src/serializers/relation-serializer.js";

describe("relation serializer", () => {
    const relation = new Relation({
        id: toEntityId("relation-1"),
        sourceId: toEntityId("entity-1"),
        targetId: toEntityId("entity-2"),
        type: "depends_on",
        createdAt: new Date("2026-01-01T10:00:00.000Z")
    });

    it("serializes a relation", () => {
        const json = serializeRelation(relation);
        const data = JSON.parse(json);

        expect(data).toEqual({
            id: "relation-1",
            sourceId: "entity-1",
            targetId: "entity-2",
            type: "depends_on",
            createdAt: "2026-01-01T10:00:00.000Z"
        });
    });


    it("rejects non-canonical ISO dates", () => {
        const data = JSON.parse(serializeRelation(relation));

        data.createdAt = "2026-01-01T10:00:00Z";

        expect(() => deserializeRelation(JSON.stringify(data)))
            .toThrow("Invalid relation date");
    });

    it("rejects empty relation IDs", () => {
        const data = JSON.parse(serializeRelation(relation));

        data.id = "   ";

        expect(() => deserializeRelation(JSON.stringify(data)))
            .toThrow("Invalid relation data");
    });

    it("rejects empty source IDs", () => {
        const data = JSON.parse(serializeRelation(relation));

        data.sourceId = "   ";

        expect(() => deserializeRelation(JSON.stringify(data)))
            .toThrow("Invalid relation data");
    });

    it("rejects empty target IDs", () => {
        const data = JSON.parse(serializeRelation(relation));

        data.targetId = "   ";

        expect(() => deserializeRelation(JSON.stringify(data)))
            .toThrow("Invalid relation data");
    });


    it("deserializes a relation", () => {
        const restored = deserializeRelation(
            serializeRelation(relation)
        );

        expect(restored).toBeInstanceOf(Relation);
        expect(restored.id).toBe(relation.id);
        expect(restored.sourceId).toBe(relation.sourceId);
        expect(restored.targetId).toBe(relation.targetId);
        expect(restored.type).toBe(relation.type);
        expect(restored.createdAt.toISOString()).toBe(
            relation.createdAt.toISOString()
        );
    });

    it("rejects invalid JSON", () => {
        expect(() => deserializeRelation("{invalid")).toThrow(
            "Invalid relation JSON"
        );
    });

    it("rejects missing fields", () => {
        expect(() => deserializeRelation(
            JSON.stringify({ id: "relation-1" })
        )).toThrow("Invalid relation data");
    });

    it("rejects invalid dates", () => {
        expect(() => deserializeRelation(
            JSON.stringify({
                id: "relation-1",
                sourceId: "entity-1",
                targetId: "entity-2",
                type: "depends_on",
                createdAt: "invalid-date"
            })
        )).toThrow("Invalid relation date");
    });

    it("rejects self-relations", () => {
        expect(() => deserializeRelation(
            JSON.stringify({
                id: "relation-1",
                sourceId: "entity-1",
                targetId: "entity-1",
                type: "depends_on",
                createdAt: "2026-01-01T10:00:00.000Z"
            })
        )).toThrow("An entity cannot be related to itself");
    });

    it("rejects empty relation types", () => {
        expect(() => deserializeRelation(
            JSON.stringify({
                id: "relation-1",
                sourceId: "entity-1",
                targetId: "entity-2",
                type: "   ",
                createdAt: "2026-01-01T10:00:00.000Z"
            })
        )).toThrow("Invalid relation data");
    });
});
