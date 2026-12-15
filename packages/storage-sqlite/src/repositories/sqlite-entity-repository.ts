import type { Entity } from "@sephira/core";
import type { Database } from "sql.js";

import type { Repository } from "@sephira/core";

export class SqliteEntityRepository<T extends Entity>
    implements Repository<T> {
    constructor(
        private readonly database: Database,
        private readonly deserialize: (data: string) => T,
        private readonly serialize: (entity: T) => string
    ) { }

    async findById(id: string): Promise<T | null> {
        const statement = this.database.prepare(
            "SELECT data FROM entities WHERE id = ?"
        );

        try {
            statement.bind([id]);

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
            "SELECT data FROM entities ORDER BY created_at ASC"
        );

        const entities: T[] = [];

        try {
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
        this.database.run(
            `
        INSERT INTO entities (
          id,
          type,
          data,
          created_at,
          updated_at
        )
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          type = excluded.type,
          data = excluded.data,
          updated_at = excluded.updated_at
      `,
            [
                entity.id,
                entity.type,
                this.serialize(entity),
                entity.createdAt.toISOString(),
                entity.updatedAt.toISOString()
            ]
        );
    }

    async delete(id: string): Promise<void> {
        this.database.run(
            "DELETE FROM entities WHERE id = ?",
            [id]
        );
    }

    async exists(id: string): Promise<boolean> {
        const statement = this.database.prepare(
            "SELECT 1 FROM entities WHERE id = ? LIMIT 1"
        );

        try {
            statement.bind([id]);
            return statement.step();
        } finally {
            statement.free();
        }
    }
}
