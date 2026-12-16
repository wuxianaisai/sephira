
import type { Database, SqlValue } from "sql.js";
import type {
    EntityId,
    Relation,
    RelationRepository
} from "@sephira/core";

import {
    deserializeRelation
} from "../serializers/relation-serializer.js";

export class SqliteRelationRepository implements RelationRepository {
    constructor(private readonly database: Database) {}

    async findById(id: EntityId): Promise<Relation | null> {
        const statement = this.database.prepare(
            "SELECT id, source_id, target_id, type, created_at FROM relations WHERE id = ?"
        );

        try {
            statement.bind([id]);

            if (!statement.step()) {
                return null;
            }

            return this.deserializeRow(statement.getAsObject());
        } finally {
            statement.free();
        }
    }

    async findAll(): Promise<readonly Relation[]> {
        return this.query(
            "SELECT id, source_id, target_id, type, created_at FROM relations ORDER BY created_at ASC"
        );
    }

    async findBySourceId(
        sourceId: EntityId
    ): Promise<readonly Relation[]> {
        return this.query(
            "SELECT id, source_id, target_id, type, created_at FROM relations WHERE source_id = ? ORDER BY created_at ASC",
            [sourceId]
        );
    }

    async findByTargetId(
        targetId: EntityId
    ): Promise<readonly Relation[]> {
        return this.query(
            "SELECT id, source_id, target_id, type, created_at FROM relations WHERE target_id = ? ORDER BY created_at ASC",
            [targetId]
        );
    }

    async findByEntityId(
        entityId: EntityId
    ): Promise<readonly Relation[]> {
        return this.query(
            `SELECT id, source_id, target_id, type, created_at
             FROM relations
             WHERE source_id = ? OR target_id = ?
             ORDER BY created_at ASC`,
            [entityId, entityId]
        );
    }

    async findByType(type: string): Promise<readonly Relation[]> {
        return this.query(
            "SELECT id, source_id, target_id, type, created_at FROM relations WHERE type = ? ORDER BY created_at ASC",
            [type.trim()]
        );
    }

    async findMatching(
        filters: {
            sourceId?: EntityId;
            targetId?: EntityId;
            entityId?: EntityId;
            type?: string;
        }
    ): Promise<readonly Relation[]> {
        const conditions: string[] = [];
        const parameters: SqlValue[] = [];

        if (filters.entityId !== undefined) {
            conditions.push("(source_id = ? OR target_id = ?)");
            parameters.push(filters.entityId, filters.entityId);
        }

        if (filters.sourceId !== undefined) {
            conditions.push("source_id = ?");
            parameters.push(filters.sourceId);
        }

        if (filters.targetId !== undefined) {
            conditions.push("target_id = ?");
            parameters.push(filters.targetId);
        }

        if (filters.type !== undefined) {
            conditions.push("type = ?");
            parameters.push(filters.type.trim());
        }

        const whereClause = conditions.length > 0
            ? `WHERE ${conditions.join(" AND ")}`
            : "";

        return this.query(
            `SELECT id, source_id, target_id, type, created_at
             FROM relations
             ${whereClause}
             ORDER BY created_at ASC`,
            parameters
        );
    }

    async save(relation: Relation): Promise<void> {
        this.database.run(
            `INSERT INTO relations (
                id,
                source_id,
                target_id,
                type,
                created_at
            )
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                source_id = excluded.source_id,
                target_id = excluded.target_id,
                type = excluded.type,
                created_at = excluded.created_at`,
            [
                relation.id,
                relation.sourceId,
                relation.targetId,
                relation.type,
                relation.createdAt.toISOString()
            ]
        );
    }

    async delete(id: EntityId): Promise<void> {
        this.database.run(
            "DELETE FROM relations WHERE id = ?",
            [id]
        );
    }

    async deleteByEntityId(entityId: EntityId): Promise<void> {
        this.database.run(
            "DELETE FROM relations WHERE source_id = ? OR target_id = ?",
            [entityId, entityId]
        );
    }

    async exists(id: EntityId): Promise<boolean> {
        const statement = this.database.prepare(
            "SELECT 1 FROM relations WHERE id = ? LIMIT 1"
        );

        try {
            statement.bind([id]);
            return statement.step();
        } finally {
            statement.free();
        }
    }

    private async query(
        sql: string,
        parameters: SqlValue[] = []
    ): Promise<readonly Relation[]> {
        const statement = this.database.prepare(sql);
        const relations: Relation[] = [];

        try {
            if (parameters.length > 0) {
                statement.bind(parameters);
            }

            while (statement.step()) {
                relations.push(
                    this.deserializeRow(statement.getAsObject())
                );
            }

            return relations;
        } finally {
            statement.free();
        }
    }

    private deserializeRow(row: Record<string, unknown>): Relation {
        return deserializeRelation(
            JSON.stringify({
                id: row.id,
                sourceId: row.source_id,
                targetId: row.target_id,
                type: row.type,
                createdAt: row.created_at
            })
        );
    }
}

export function createSqliteRelationRepository(
    database: Database
): SqliteRelationRepository {
    return new SqliteRelationRepository(database);
}
