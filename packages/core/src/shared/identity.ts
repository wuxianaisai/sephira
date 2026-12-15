
export type EntityId = string & {
  readonly __brand: "EntityId";
};

export interface IdGenerator {
  generate(): EntityId;
}

export function toEntityId(value: string): EntityId {
  if (!value.trim()) {
    throw new Error("Entity ID cannot be empty");
  }

  return value as EntityId;
}
