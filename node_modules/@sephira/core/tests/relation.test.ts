import { describe, it, expect } from "vitest";
import {
    Relation,
    ValidationError
} from "../src/index.js";
import type { EntityId } from "../src/index.js";

describe("Relation", () => {
    const now = new Date("2026-12-16T10:00:00.000Z");

    const props = {
        id: "relation-1" as EntityId,
        sourceId: "entity-1" as EntityId,
        targetId: "entity-2" as EntityId,
        type: "depends_on",
        createdAt: now
    };

    it("creates a relation", () => {
        const relation = new Relation(props);

        expect(relation.id).toBe(props.id);
        expect(relation.sourceId).toBe(props.sourceId);
        expect(relation.targetId).toBe(props.targetId);
        expect(relation.type).toBe("depends_on");
    });

    it("trims the relation type", () => {
        const relation = new Relation({
            ...props,
            type: "  contains  "
        });

        expect(relation.type).toBe("contains");
    });

    it("rejects self-relations", () => {
        expect(() => new Relation({
            ...props,
            targetId: props.sourceId
        })).toThrow(ValidationError);
    });

    it("rejects an empty relation type", () => {
        expect(() => new Relation({
            ...props,
            type: " "
        })).toThrow(ValidationError);
    });

    it("rejects an invalid date", () => {
        expect(() => new Relation({
            ...props,
            createdAt: new Date("invalid")
        })).toThrow(ValidationError);
    });

    it("protects the creation date from external mutation", () => {
        const relation = new Relation(props);

        now.setFullYear(2030);

        expect(relation.createdAt.getFullYear()).toBe(2026);
    });
});