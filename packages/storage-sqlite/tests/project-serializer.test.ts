import { describe, it, expect } from "vitest";
import { Project } from "@sephira/core";
import { serializeProject, deserializeProject } from "../src/serializers/project-serializer.js";
import type { EntityId } from "@sephira/core";

describe("Project serializer", () => {
    const project = new Project({
        id: "01912345-6789-7abc-8def-0123456789ab" as EntityId,
        title: "Sephira",
        description: "Personal OS",
        status: "active",
        createdAt: new Date("2026-01-01T10:00:00Z"),
        updatedAt: new Date("2026-01-02T10:00:00Z")
    });

    it("should serialize a project", () => {
        const json = serializeProject(project);
        const data = JSON.parse(json);

        expect(data.id).toBe(project.id);
        expect(data.type).toBe("project");
        expect(data.title).toBe("Sephira");
        expect(data.status).toBe("active");
    });


    it("should reject non-canonical ISO dates", () => {
        const data = JSON.parse(serializeProject(project));

        data.createdAt = "2026-01-01T10:00:00Z";

        expect(() => deserializeProject(JSON.stringify(data)))
            .toThrow("Invalid project dates");
    });

    it("should reject an empty project title", () => {
        const data = JSON.parse(serializeProject(project));

        data.title = "   ";

        expect(() => deserializeProject(JSON.stringify(data)))
            .toThrow("Project title cannot be empty");
    });

    it("should reject an empty project ID", () => {
        const data = JSON.parse(serializeProject(project));

        data.id = "   ";

        expect(() => deserializeProject(JSON.stringify(data)))
            .toThrow("Entity ID cannot be empty");
    });

    it("should restore a project without description", () => {
        const data = JSON.parse(serializeProject(project));

        delete data.description;

        const restored = deserializeProject(JSON.stringify(data));

        expect(restored).toBeInstanceOf(Project);
        expect(restored.description).toBeUndefined();
    });


    it("should deserialize a project", () => {
        const restored = deserializeProject(serializeProject(project));

        expect(restored).toBeInstanceOf(Project);
        expect(restored.id).toBe(project.id);
        expect(restored.title).toBe(project.title);
        expect(restored.description).toBe(project.description);
        expect(restored.status).toBe(project.status);
        expect(restored.createdAt).toEqual(project.createdAt);
        expect(restored.updatedAt).toEqual(project.updatedAt);
    });

    it("should reject invalid JSON", () => {
        expect(() => deserializeProject("{invalid"))
            .toThrow("Invalid project JSON");
    });

    it("should reject an incorrect entity type", () => {
        const data = JSON.parse(serializeProject(project));
        data.type = "task";

        expect(() => deserializeProject(JSON.stringify(data)))
            .toThrow("Invalid project fields");
    });

    it("should reject an invalid status", () => {
        const data = JSON.parse(serializeProject(project));
        data.status = "unknown";

        expect(() => deserializeProject(JSON.stringify(data)))
            .toThrow("Invalid project fields");
    });

    it("should reject invalid dates", () => {
        const data = JSON.parse(serializeProject(project));
        data.createdAt = "invalid-date";

        expect(() => deserializeProject(JSON.stringify(data)))
            .toThrow("Invalid project dates");
    });
});