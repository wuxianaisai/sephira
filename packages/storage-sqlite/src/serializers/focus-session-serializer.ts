import { FocusSession, toEntityId } from "@sephira/core";

interface SerializedFocusSession {
    id: string;
    taskId: string | null;
    startedAt: string;
    endedAt: string;
    durationSeconds: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

function parseJson(json: string): unknown {
    try {
        return JSON.parse(json);
    } catch {
        throw new Error("Invalid focus session JSON");
    }
}

function parseDate(value: string): Date {
    const date = new Date(value);

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString() !== value
    ) {
        throw new Error("Invalid focus session date");
    }

    return date;
}

export function serializeFocusSession(
    session: FocusSession
): string {
    const data: SerializedFocusSession = {
        id: session.id,
        taskId: session.taskId,
        startedAt: session.startedAt.toISOString(),
        endedAt: session.endedAt.toISOString(),
        durationSeconds: session.durationSeconds
    };

    return JSON.stringify(data);
}

export function deserializeFocusSession(
    json: string
): FocusSession {
    const data = parseJson(json);

    if (
        !isRecord(data) ||
        typeof data.id !== "string" ||
        (
            data.taskId !== null &&
            typeof data.taskId !== "string"
        ) ||
        typeof data.startedAt !== "string" ||
        typeof data.endedAt !== "string" ||
        typeof data.durationSeconds !== "number" ||
        !Number.isSafeInteger(data.durationSeconds) ||
        data.durationSeconds <= 0
    ) {
        throw new Error("Invalid focus session data");
    }

    return new FocusSession({
        id: toEntityId(data.id),
        taskId: data.taskId === null
            ? null
            : toEntityId(data.taskId),
        startedAt: parseDate(data.startedAt),
        endedAt: parseDate(data.endedAt),
        durationSeconds: data.durationSeconds
    });
}
