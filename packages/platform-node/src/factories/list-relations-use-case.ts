import { ListRelations } from "@sephira/core";
import { createSqliteRelationRepository } from "@sephira/storage-sqlite";
import type { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";

export function createListRelationsUseCase(
    databaseManager: NodeSqliteDatabaseManager
): ListRelations {
    const repository = createSqliteRelationRepository(
        databaseManager.connection
    );

    return new ListRelations(repository);
}
