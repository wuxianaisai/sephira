import { describe, it, expect } from "vitest";
import { executeWithResult } from "../src/application/utils/execute-with-result.js";
import {
    ValidationError,
    NotFoundError
} from "../src/shared/errors.js";
import {
    isSuccess,
    isFailure
} from "../src/shared/result.js";

describe("executeWithResult", () => {
    it("should return success when operation succeeds", async () => {
        const result = await executeWithResult(async () => "Hello Sephira");

        expect(isSuccess(result)).toBe(true);

        if (isSuccess(result)) {
            expect(result.value).toBe("Hello Sephira");
        }
    });

    it("should return failure for ValidationError", async () => {
        const result = await executeWithResult(async () => {
            throw new ValidationError("Invalid title");
        });

        expect(isFailure(result)).toBe(true);

        if (isFailure(result)) {
            expect(result.error).toBeInstanceOf(ValidationError);
        }
    });

    it("should return failure for NotFoundError", async () => {
        const result = await executeWithResult(async () => {
            throw new NotFoundError("Task not found", "task-123");
        });

        expect(isFailure(result)).toBe(true);

        if (isFailure(result)) {
            expect(result.error).toBeInstanceOf(NotFoundError);
        }
    });

    it("should rethrow unexpected errors", async () => {
        await expect(
            executeWithResult(async () => {
                throw new Error("Unexpected database failure");
            })
        ).rejects.toThrow("Unexpected database failure");
    });
});