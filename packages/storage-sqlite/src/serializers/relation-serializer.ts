import { Relation, toEntityId } from "@sephira/core";

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

export function serializeRelation(relation: Relation): string {
    return JSON.stringify({
        id: relation.id,
        sourceId: relation.sourceId,
        targetId: relation.targetId,
        type: relation.type,
        createdAt: relation.createdAt.toISOString()
    });
}

export function deserializeRelation(json: string): Relation {
    let data: unknown;

    try {
        data = JSON.parse(json);
    } catch {
        throw new Error("Invalid relation JSON");
    }

    if (
        !isRecord(data) ||
        typeof data.id !== "string" ||
        data.id.trim().length === 0 ||
        typeof data.sourceId !== "string" ||
        data.sourceId.trim().length === 0 ||
        typeof data.targetId !== "string" ||
        data.targetId.trim().length === 0 ||
        typeof data.type !== "string" ||
        data.type.trim().length === 0 ||
        typeof data.createdAt !== "string"
    ) {
        throw new Error("Invalid relation data");
    }

    const createdAt = new Date(data.createdAt);

    if (Number.isNaN(createdAt.getTime())) {
        throw new Error("Invalid relation date");
    }

    return new Relation({
        id: toEntityId(data.id),
        sourceId: toEntityId(data.sourceId),
        targetId: toEntityId(data.targetId),
        type: data.type,
        createdAt
    });
}
