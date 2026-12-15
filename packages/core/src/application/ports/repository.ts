
import type { Entity } from "../../domain/entities/entity.js";
import type { EntityId } from "../../shared/identity.js";

export interface Repository<T extends Entity> {
  findById(id: EntityId): Promise<T | null>;

  findAll(): Promise<readonly T[]>;

  save(entity: T): Promise<void>;

  delete(id: EntityId): Promise<void>;

  exists(id: EntityId): Promise<boolean>;
}
