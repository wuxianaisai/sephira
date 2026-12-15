
import { describe, expect, it } from "vitest";

import {
  ValidationError,
  NotFoundError,
  AlreadyExistsError,
  OperationFailedError
} from "../src/shared/errors.js";

describe("Domain Errors", () => {
  it("creates a validation error", () => {
    const error = new ValidationError("Invalid title");

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("ValidationError");
    expect(error.code).toBe("VALIDATION_ERROR");
  });

  it("creates a not found error", () => {
    const error = new NotFoundError("Task", "task-001");

    expect(error.message).toContain("task-001");
    expect(error.code).toBe("NOT_FOUND");
  });

  it("creates an already exists error", () => {
    const error = new AlreadyExistsError("Task", "task-001");

    expect(error.code).toBe("ALREADY_EXISTS");
  });

  it("creates an operation failed error", () => {
    const error = new OperationFailedError("Database unavailable");

    expect(error.code).toBe("OPERATION_FAILED");
  });
});
