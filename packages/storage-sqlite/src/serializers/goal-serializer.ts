import { Goal, toEntityId } from "@sephira/core";
import type { GoalStatus } from "@sephira/core";

interface SerializedGoal {
    id: string;
    type: "goal";
    title: string;
    description: string;
    status: GoalStatus;
    targetDate: string | null;
    createdAt: string;
    updatedAt: string;
}

const GOAL_STATUSES = [
    "active",
    "on_hold",
    "completed",
    "archived"
] as const satisfies readonly GoalStatus[];

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

function isGoalStatus(value: unknown): value is GoalStatus {
    return GOAL_STATUSES.some((status) => status === value);
}

function isValidTargetDate(value: unknown): value is string | null {
    if (value === null) {
        return true;
    }

    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    return (
        Number.isFinite(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
    );
}

function parseJson(json: string): unknown {
    try {
        return JSON.parse(json);
    } catch {
        throw new Error("Invalid goal JSON");
    }
}

function parseDate(value: string): Date {
    const date = new Date(value);

    if (
        !Number.isFinite(date.getTime()) ||
        date.toISOString() !== value
    ) {
        throw new Error("Invalid goal dates");
    }

    return date;
}

export function serializeGoal(goal: Goal): string {
    const data: SerializedGoal = {
        id: goal.id,
        type: "goal",
        title: goal.title,
        description: goal.description,
        status: goal.status,
        targetDate: goal.targetDate,
        createdAt: goal.createdAt.toISOString(),
        updatedAt: goal.updatedAt.toISOString()
    };

    return JSON.stringify(data);
}

export function deserializeGoal(json: string): Goal {
    const data = parseJson(json);

    if (
        !isRecord(data) ||
        typeof data.id !== "string" ||
        data.type !== "goal" ||
        typeof data.title !== "string" ||
        typeof data.description !== "string" ||
        !isGoalStatus(data.status) ||
        !isValidTargetDate(data.targetDate) ||
        typeof data.createdAt !== "string" ||
        typeof data.updatedAt !== "string"
    ) {
        throw new Error("Invalid goal data");
    }

    return new Goal({
        id: toEntityId(data.id),
        title: data.title,
        description: data.description,
        status: data.status,
        targetDate: data.targetDate,
        createdAt: parseDate(data.createdAt),
        updatedAt: parseDate(data.updatedAt)
    });
}