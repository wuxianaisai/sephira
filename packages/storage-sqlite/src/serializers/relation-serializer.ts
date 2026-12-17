import { Relation, toEntityId } from "@sephira/core";

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

function parseJson(json: string): unknown {
    try {
        return JSON.parse(json);
    } catch {
        throw new Error("Invalid relation JSON");
    }
}

function parseDate(value: string): Date {
    const date = new Date(value);

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString() !== value
    ) {
        throw new Error("Invalid relation date");
    }

    return date;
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
    const data = parseJson(json);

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

    return new Relation({
        id: toEntityId(data.id),
        sourceId: toEntityId(data.sourceId),
        targetId: toEntityId(data.targetId),
        type: data.type,
        createdAt: parseDate(data.createdAt)
    });
}
