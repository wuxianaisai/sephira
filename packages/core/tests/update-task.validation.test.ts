import { describe, it, expect, vi } from "vitest";
import { UpdateTask } from "../src/application/use-cases/update-task.js";
import { ValidationError } from "../src/shared/errors.js";
import { FixedClock } from "../src/shared/clock.js";
import type { Repository } from "../src/application/ports/repository.js";
import type { UnitOfWork } from "../src/application/ports/unit-of-work.js";
import type { Task } from "../src/domain/entities/task.js";
import type { EntityId, } from "../src/shared/identity.js";

describe("UpdateTask validation", () => {
    const repository = {
        findById: vi.fn(),
        save: vi.fn()
    } as unknown as Repository<Task>;

    const unitOfWork = {
        execute: vi.fn()
    } as unknown as UnitOfWork;

    const clock = new FixedClock(new Date("2026-01-01T10:00:00Z"));

    const useCase = new UpdateTask(repository, unitOfWork, clock);

    const id = "01912345-6789-7abc-8def-0123456789ab" as EntityId;

    it("should reject an empty title", async () => {
        await expect(
            useCase.execute({ id, title: "   " })
        ).rejects.toBeInstanceOf(ValidationError);
    });

    it("should reject a non-string description", async () => {
        await expect(
            useCase.execute({
                id,
                description: 123 as unknown as string
            })
        ).rejects.toBeInstanceOf(ValidationError);
    });

    it("should reject an invalid status", async () => {
        await expect(
            useCase.execute({
                id,
                status: "invalid" as Task["status"]
            })
        ).rejects.toBeInstanceOf(ValidationError);
    });

    it("should reject invalid input before starting a transaction", async () => {
        const execute = vi.mocked(unitOfWork.execute);
        execute.mockClear();

        await expect(
            useCase.execute({ id, title: "" })
        ).rejects.toBeInstanceOf(ValidationError);

        expect(execute).not.toHaveBeenCalled();
    });
});