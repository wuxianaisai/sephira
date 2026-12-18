import { describe, expect, it, vi } from "vitest";

import { DeleteProject } from "../src/application/use-cases/delete-project.js";

import type { Repository } from "../src/application/ports/repository.js";
import type { UnitOfWork } from "../src/application/ports/unit-of-work.js";
import type { OutboxRepository } from "../src/application/ports/outbox-repository.js";
import type { SerializedDomainEvent } from "../src/domain/events/serialized-domain-event.js";

import { Project } from "../src/domain/entities/project.js";
import type { Clock } from "../src/shared/clock.js";

import {
    toEntityId,
    type IdGenerator
} from "../src/shared/identity.js";

class InMemoryProjectRepository implements Repository<Project> {
    readonly items = new Map<string, Project>();

    async findById(id: string): Promise<Project | null> {
        return this.items.get(id) ?? null;
    }

    async findAll(): Promise<Project[]> {
        return [...this.items.values()];
    }

    async save(project: Project): Promise<void> {
        this.items.set(project.id, project);
    }

    async delete(id: string): Promise<void> {
        this.items.delete(id);
    }

    async exists(id: string): Promise<boolean> {
        return this.items.has(id);
    }
}

class TestUnitOfWork implements UnitOfWork {
    executeCount = 0;

    async execute<T>(operation: () => Promise<T>): Promise<T> {
        this.executeCount++;
        return operation();
    }
}

describe("DeleteProject", () => {
    const fixedDate = new Date("2026-12-16T10:00:00.000Z");

    function createClock(): Clock {
        return {
            now: () => new Date(fixedDate)
        };
    }

    function setup() {
        const repository = new InMemoryProjectRepository();
        const unitOfWork = new TestUnitOfWork();

        const project = new Project({
            id: toEntityId("project-1"),
            title: "Project to delete",
            createdAt: new Date("2026-12-15T10:00:00.000Z"),
            updatedAt: new Date("2026-12-15T10:00:00.000Z")
        });

        repository.items.set(project.id, project);

        const enqueue = vi.fn(
            async (_event: SerializedDomainEvent): Promise<void> => {}
        );

        const outboxRepository = {
            enqueue,
            findPending: vi.fn(async () => []),
            markAsProcessed: vi.fn(async () => {}),
            recordFailure: vi.fn(async () => {})
        } satisfies OutboxRepository;

        const idGenerator: IdGenerator = {
            generate: vi.fn(() => toEntityId("event-1"))
        };

        const useCase = new DeleteProject(
            repository,
            unitOfWork,
            createClock(),
            idGenerator,
            outboxRepository
        );

        return {
            repository,
            unitOfWork,
            project,
            useCase,
            enqueue,
            outboxRepository
        };
    }

    it("deletes an existing project", async () => {
        const { repository, useCase, project } = setup();

        await useCase.execute({ id: project.id });

        expect(await repository.findById(project.id)).toBeNull();
        expect(await repository.exists(project.id)).toBe(false);
    });

    it("executes deletion inside a unit of work", async () => {
        const { useCase, unitOfWork, project } = setup();

        await useCase.execute({ id: project.id });

        expect(unitOfWork.executeCount).toBe(1);
    });

    it("enqueues ProjectDeletedEvent after successful deletion", async () => {
        const {
            repository,
            useCase,
            project,
            enqueue
        } = setup();

        await useCase.execute({ id: project.id });

        expect(await repository.findById(project.id)).toBeNull();
        expect(enqueue).toHaveBeenCalledOnce();

        const event = enqueue.mock.calls[0]![0];

        expect(event.eventType).toBe("project.deleted");
        expect(event.eventId).toBe("event-1");
        expect(event.aggregateId).toBe(project.id);
        expect(event.occurredAt).toBe(fixedDate.toISOString());

        expect(event.payload).toEqual({
            title: "Project to delete"
        });
    });

    it("does not enqueue an event when deletion fails", async () => {
        const {
            repository,
            useCase,
            project,
            enqueue
        } = setup();

        vi.spyOn(repository, "delete").mockRejectedValue(
            new Error("Database error")
        );

        await expect(
            useCase.execute({ id: project.id })
        ).rejects.toThrow("Database error");

        expect(enqueue).not.toHaveBeenCalled();
        expect(await repository.findById(project.id)).toBe(project);
    });

    it("does not enqueue an event when the project does not exist", async () => {
        const { useCase, enqueue, repository } = setup();

        await expect(
            useCase.execute({
                id: toEntityId("missing-project")
            })
        ).rejects.toThrow("Project not found");

        expect(enqueue).not.toHaveBeenCalled();
        expect(repository.items.size).toBe(1);
    });

    it("requires an IdGenerator when OutboxRepository is configured", async () => {
        const {
            repository,
            unitOfWork,
            project,
            outboxRepository
        } = setup();

        const useCase = new DeleteProject(
            repository,
            unitOfWork,
            createClock(),
            undefined as unknown as IdGenerator,
            outboxRepository
        );

        await expect(
            useCase.execute({ id: project.id })
        ).rejects.toThrow(
            "IdGenerator is required when OutboxRepository is configured"
        );

        expect(unitOfWork.executeCount).toBe(0);
        expect(await repository.findById(project.id)).toBe(project);
    });
});
