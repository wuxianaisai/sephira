import { describe, it, expect } from "vitest";
import {
    assertNonEmptyString,
    assertOptionalString
} from "../src/shared/validation.js";
import { ValidationError } from "../src/shared/errors.js";

describe("Validation utilities", () => {
    describe("assertNonEmptyString", () => {
        it("should accept a non-empty string", () => {
            expect(() => assertNonEmptyString("Hello", "Title")).not.toThrow();
        });

        it("should reject an empty string", () => {
            expect(() => assertNonEmptyString("", "Title"))
                .toThrow(ValidationError);
        });

        it("should reject a whitespace-only string", () => {
            expect(() => assertNonEmptyString("   ", "Title"))
                .toThrow(ValidationError);
        });

        it("should reject a non-string value", () => {
            expect(() => assertNonEmptyString(123, "Title"))
                .toThrow(ValidationError);
        });
    });

    describe("assertOptionalString", () => {
        it("should accept a string", () => {
            expect(() => assertOptionalString("Description", "Description"))
                .not.toThrow();
        });

        it("should accept undefined", () => {
            expect(() => assertOptionalString(undefined, "Description"))
                .not.toThrow();
        });

        it("should reject a non-string value", () => {
            expect(() => assertOptionalString(123, "Description"))
                .toThrow(ValidationError);
        });
    });
});