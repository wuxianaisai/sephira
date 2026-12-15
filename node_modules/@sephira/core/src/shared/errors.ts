
export type ErrorCode =
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "ALREADY_EXISTS"
  | "PERMISSION_DENIED"
  | "OPERATION_FAILED"
  | "UNEXPECTED_ERROR";

export abstract class DomainError extends Error {
  abstract readonly code: ErrorCode;

  protected constructor(message: string) {
    super(message);

    this.name = new.target.name;

    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ValidationError extends DomainError {
  readonly code = "VALIDATION_ERROR";

  constructor(message: string) {
    super(message);
  }
}

export class NotFoundError extends DomainError {
  readonly code = "NOT_FOUND";

  constructor(entity: string, id: string) {
    super(`${entity} with ID "${id}" was not found`);
  }
}

export class AlreadyExistsError extends DomainError {
  readonly code = "ALREADY_EXISTS";

  constructor(entity: string, id: string) {
    super(`${entity} with ID "${id}" already exists`);
  }
}

export class OperationFailedError extends DomainError {
  readonly code = "OPERATION_FAILED";

  constructor(message: string) {
    super(message);
  }
}
