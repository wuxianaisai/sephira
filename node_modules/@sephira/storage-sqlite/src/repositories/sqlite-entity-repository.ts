import type { Entity, Repository } from "@sephira/core";
import type { Database } from "sql.js";

export class SqliteEntityRepository<T extends Entity>
    implements Repository<T> {
    constructor(
        private readonly database: Database,
        private readonly deserialize: (data: string) => T,
        private readonly serialize: (entity: T) => string,
        private readonly entityType?: string
    ) { }

    async findById(id: string): Promise<T | null> {
        const statement = this.database.prepare(
            this.entityType
                ? "SELECT data FROM entities WHERE id = ? AND type = ?"
                : "SELECT data FROM entities WHERE id = ?"
        );

        try {
            statement.bind(
                this.entityType ? [id, this.entityType] : [id]
            );

            if (!statement.step()) {
                return null;
            }

            const result = statement.getAsObject() as {
                data: string;
            };

            return this.deserialize(result.data);
        } finally {
            statement.free();
        }
    }

    async findAll(): Promise<T[]> {
        const statement = this.database.prepare(
            this.entityType
                ? "SELECT data FROM entities WHERE type = ? ORDER BY created_at ASC"
                : "SELECT data FROM entities ORDER BY created_at ASC"
        );

        const entities: T[] = [];

        try {
            if (this.entityType) {
                statement.bind([this.entityType]);
            }

            while (statement.step()) {
                const result = statement.getAsObject() as {
                    data: string;
                };

                entities.push(this.deserialize(result.data));
            }

            return entities;
        } finally {
            statement.free();
        }
    }

    async save(entity: T): Promise<void> {
        if (this.entityType && entity.type !== this.entityType) {
            throw new Error(
                `Expected entity type "${this.entityType}", received "${entity.type}"`
            );
        }

        this.database.run(
            `INSERT INTO entities (id, type, data, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       data = excluded.data,
       updated_at = excluded.updated_at
     WHERE entities.type = excluded.type`,
            [
                entity.id,
                entity.type,
                this.serialize(entity),
                entity.createdAt.toISOString(),
                entity.updatedAt.toISOString()
            ]
        );

        if (this.database.getRowsModified() === 0) {
            throw new Error(
                `Cannot overwrite an entity with a different type: ${entity.id}`
            );
        }
    }

    async delete(id: string): Promise<void> {
        this.database.run(
            this.entityType
                ? "DELETE FROM entities WHERE id = ? AND type = ?"
                : "DELETE FROM entities WHERE id = ?",
            this.entityType ? [id, this.entityType] : [id]
        );
    }

    async exists(id: string): Promise<boolean> {
        const statement = this.database.prepare(
            this.entityType
                ? "SELECT 1 FROM entities WHERE id = ? AND type = ? LIMIT 1"
                : "SELECT 1 FROM entities WHERE id = ? LIMIT 1"
        );

        try {
            statement.bind(
                this.entityType ? [id, this.entityType] : [id]
            );

            return statement.step();
        } finally {
            statement.free();
        }
    }
}
