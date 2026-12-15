import type { Result } from "../../shared/result.js";
import { success, failure } from "../../shared/result.js";
import { DomainError } from "../../shared/errors.js";

export async function executeWithResult<T>(
    operation: () => Promise<T>
): Promise<Result<T, DomainError>> {
    try {
        const value = await operation();
        return success(value);
    } catch (error) {
        if (error instanceof DomainError) {
            return failure(error);
        }

        throw error;
    }
}