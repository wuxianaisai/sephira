import { Project } from "@sephira/core";
import type { ProjectStatus } from "@sephira/core";
import type { EntityId } from "@sephira/core";

const PROJECT_STATUSES: ProjectStatus[] = [
    "active",
    "on_hold",
    "completed",
    "archived"
];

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
    let data: unknown;

    try {
        data = JSON.parse(json);
    } catch {
        throw new Error("Invalid project JSON");
    }

    if (
        typeof data !== "object" ||
        data === null ||
        !("id" in data) ||
        !("type" in data) ||
        !("title" in data) ||
        !("status" in data) ||
        !("createdAt" in data) ||
        !("updatedAt" in data)
    ) {
        throw new Error("Invalid project data");
    }

    const project = data as Record<string, unknown>;

    if (
        typeof project.id !== "string" ||
        project.type !== "project" ||
        typeof project.title !== "string" ||
        (project.description !== undefined &&
            typeof project.description !== "string") ||
        typeof project.status !== "string" ||
        !PROJECT_STATUSES.includes(project.status as ProjectStatus) ||
        typeof project.createdAt !== "string" ||
        typeof project.updatedAt !== "string"
    ) {
        throw new Error("Invalid project fields");
    }

    const createdAt = new Date(project.createdAt);
    const updatedAt = new Date(project.updatedAt);

    if (
        Number.isNaN(createdAt.getTime()) ||
        Number.isNaN(updatedAt.getTime())
    ) {
        throw new Error("Invalid project dates");
    }

    return new Project({
        id: project.id as EntityId,
        title: project.title,
        description: project.description as string | undefined,
        status: project.status as ProjectStatus,
        createdAt,
        updatedAt
    });
}