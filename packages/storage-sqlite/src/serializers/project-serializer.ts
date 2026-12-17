import { Project, toEntityId } from "@sephira/core";
import type { ProjectStatus } from "@sephira/core";

const PROJECT_STATUSES = [
    "active",
    "on_hold",
    "completed",
    "archived"
] as const satisfies readonly ProjectStatus[];

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

function isProjectStatus(value: unknown): value is ProjectStatus {
    return PROJECT_STATUSES.some((status) => status === value);
}

function parseJson(json: string): unknown {
    try {
        return JSON.parse(json);
    } catch {
        throw new Error("Invalid project JSON");
    }
}

function parseDate(value: string): Date {
    const date = new Date(value);

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString() !== value
    ) {
        throw new Error("Invalid project dates");
    }

    return date;
}

export function serializeProject(project: Project): string {
    return JSON.stringify({
        id: project.id,
        type: project.type,
        title: project.title,
        description: project.description,
        status: project.status,
        createdAt: project.createdAt.toISOString(),
        updatedAt: project.updatedAt.toISOString()
    });
}

export function deserializeProject(json: string): Project {
    const data = parseJson(json);

    if (
        !isRecord(data) ||
        typeof data.id !== "string" ||
        data.type !== "project" ||
        typeof data.title !== "string" ||
        (data.description !== undefined &&
            typeof data.description !== "string") ||
        !isProjectStatus(data.status) ||
        typeof data.createdAt !== "string" ||
        typeof data.updatedAt !== "string"
    ) {
        throw new Error("Invalid project fields");
    }

    return new Project({
        id: toEntityId(data.id),
        title: data.title,
        description: data.description,
        status: data.status,
        createdAt: parseDate(data.createdAt),
        updatedAt: parseDate(data.updatedAt)
    });
}
