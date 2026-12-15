
import { describe, expect, it } from "vitest";

import {
  success,
  failure,
  isSuccess,
  isFailure
} from "../src/shared/result.js";

describe("Result", () => {
  it("creates a successful result", () => {
    const result = success(42);

    expect(result.success).toBe(true);
    expect(result.value).toBe(42);
    expect(isSuccess(result)).toBe(true);
  });

  it("creates a failed result", () => {
    const result = failure("Something went wrong");

    expect(result.success).toBe(false);
    expect(result.error).toBe("Something went wrong");
    expect(isFailure(result)).toBe(true);
  });
});
