import type { EntityId } from "../../shared/identity.js";
import type { Relation } from "../../domain/entities/relation.js";

export interface RelationFilters {
    sourceId?: EntityId;
    targetId?: EntityId;
    entityId?: EntityId;
    type?: string;
}

export interface RelationRepository {
    findById(id: EntityId): Promise<Relation | null>;

    findAll(): Promise<readonly Relation[]>;

    findBySourceId(sourceId: EntityId): Promise<readonly Relation[]>;

    findByTargetId(targetId: EntityId): Promise<readonly Relation[]>;

    findByEntityId(entityId: EntityId): Promise<readonly Relation[]>;

    findByType(type: string): Promise<readonly Relation[]>;

    findMatching(
        filters: RelationFilters
    ): Promise<readonly Relation[]>;

    save(relation: Relation): Promise<void>;

    delete(id: EntityId): Promise<void>;

    deleteByEntityId(entityId: EntityId): Promise<void>;

    exists(id: EntityId): Promise<boolean>;
}