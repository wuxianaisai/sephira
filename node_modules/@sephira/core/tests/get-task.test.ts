import { describe, it, expect, vi } from "vitest";
import { GetTask } from "../src/application/use-cases/get-task.js";
import { Task } from "../src/domain/entities/task.js";
import { NotFoundError } from "../src/shared/errors.js";
import type { Repository } from "../src/application/ports/repository.js";
import type { EntityId } from "../src/shared/identity.js";

const task = new Task({
    id: "01912345-6789-7abc-8def-0123456789ab" as EntityId,
    title: "Test task",
    createdAt: new Date("2026-01-01T10:00:00Z"),
    updatedAt: new Date("2026-01-01T10:00:00Z")
});

describe("GetTask", () => {
    it("should return a task by id", async () => {
        const repository = {
            findById: vi.fn().mockResolvedValue(task)
        } as unknown as Repository<Task>;

        const useCase = new GetTask(repository);

        const result = await useCase.execute({ id: task.id });

        expect(result).toBe(task);
        expect(repository.findById).toHaveBeenCalledWith(task.id);
    });

    it("should throw NotFoundError when task does not exist", async () => {
        const repository = {
            findById: vi.fn().mockResolvedValue(null)
        } as unknown as Repository<Task>;

        const useCase = new GetTask(repository);

        await expect(
            useCase.execute({ id: task.id })
        ).rejects.toBeInstanceOf(NotFoundError);
    });
});