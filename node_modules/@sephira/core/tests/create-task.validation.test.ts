import { describe, it, expect, vi } from "vitest";
import { CreateTask } from "../src/application/use-cases/create-task.js";
import { ValidationError } from "../src/shared/errors.js";
import { FixedClock } from "../src/shared/clock.js";
import type { Repository } from "../src/application/ports/repository.js";
import type { UnitOfWork } from "../src/application/ports/unit-of-work.js";
import type { IdGenerator } from "../src/shared/identity.js";
import type { Task } from "../src/domain/entities/task.js";

describe("CreateTask validation", () => {
    const repository = {
        save: vi.fn()
    } as unknown as Repository<Task>;

    const unitOfWork = {
        execute: vi.fn()
    } as unknown as UnitOfWork;

    const idGenerator = {
        generate: vi.fn().mockReturnValue(
            "01912345-6789-7abc-8def-0123456789ab"
        )
    } as unknown as IdGenerator;

    const clock = new FixedClock(
        new Date("2026-01-01T10:00:00Z")
    );

    const useCase = new CreateTask(
        repository,
        unitOfWork,
        idGenerator,
        clock
    );

    it("should reject an empty title", async () => {
        await expect(
            useCase.execute({ title: "   " })
        ).rejects.toBeInstanceOf(ValidationError);
    });

    it("should reject a non-string description", async () => {
        await expect(
            useCase.execute({
                title: "Valid title",
                description: 123 as unknown as string
            })
        ).rejects.toBeInstanceOf(ValidationError);
    });

    it("should reject invalid input before starting a transaction", async () => {
        const execute = vi.mocked(unitOfWork.execute);
        execute.mockClear();

        await expect(
            useCase.execute({ title: "" })
        ).rejects.toBeInstanceOf(ValidationError);

        expect(execute).not.toHaveBeenCalled();
    });
});