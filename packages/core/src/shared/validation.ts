import { ValidationError } from "./errors.js";

export function assertNonEmptyString(
    value: unknown,
    fieldName: string
): asserts value is string {
    if (typeof value !== "string" || value.trim().length === 0) {
        throw new ValidationError(`${fieldName} must be a non-empty string`);
    }
}

export function assertOptionalString(
    value: unknown,
    fieldName: string
): asserts value is string | undefined {
    if (value !== undefined && typeof value !== "string") {
        throw new ValidationError(`${fieldName} must be a string`);
    }
}