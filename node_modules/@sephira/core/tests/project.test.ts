import { describe, it, expect } from "vitest";
import { Project } from "../src/domain/entities/project.js";
import { ValidationError } from "../src/shared/errors.js";
import type { EntityId } from "../src/shared/identity.js";

describe("Project", () => {
    const id = "01912345-6789-7abc-8def-0123456789ab" as EntityId;
    const createdAt = new Date("2026-01-01T10:00:00Z");
    const updatedAt = new Date("2026-01-01T11:00:00Z");

    const createProject = () =>
        new Project({
            id,
            title: "Sephira",
            description: "Personal operating system",
            createdAt,
            updatedAt
        });

    it("should create a project", () => {
        const project = createProject();

        expect(project.id).toBe(id);
        expect(project.type).toBe("project");
        expect(project.title).toBe("Sephira");
        expect(project.description).toBe("Personal operating system");
        expect(project.status).toBe("active");
    });

    it("should trim title and description", () => {
        const project = new Project({
            id,
            title: "  Sephira  ",
            description: "  Personal OS  ",
            createdAt,
            updatedAt
        });

        expect(project.title).toBe("Sephira");
        expect(project.description).toBe("Personal OS");
    });

    it("should reject an empty title", () => {
        expect(() => new Project({
            id,
            title: "   ",
            createdAt,
            updatedAt
        })).toThrow(ValidationError);
    });

    it("should rename a project immutably", () => {
        const original = createProject();
        const renamed = original.rename("New Sephira", updatedAt);

        expect(renamed.title).toBe("New Sephira");
        expect(original.title).toBe("Sephira");
        expect(renamed).not.toBe(original);
    });

    it("should update description immutably", () => {
        const original = createProject();
        const updated = original.updateDescription("New description", updatedAt);

        expect(updated.description).toBe("New description");
        expect(original.description).toBe("Personal operating system");
    });

    it("should change status immutably", () => {
        const original = createProject();
        const updated = original.changeStatus("completed", updatedAt);

        expect(updated.status).toBe("completed");
        expect(original.status).toBe("active");
    });

    it("should preserve creation date when updating", () => {
        const updated = createProject().rename("Updated", updatedAt);

        expect(updated.createdAt).toEqual(createdAt);
        expect(updated.updatedAt).toEqual(updatedAt);
    });
});