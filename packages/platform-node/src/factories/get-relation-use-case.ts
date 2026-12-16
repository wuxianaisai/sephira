import { GetRelation } from "@sephira/core";
import { createSqliteRelationRepository } from "@sephira/storage-sqlite";
import type { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";

export function createGetRelationUseCase(
    databaseManager: NodeSqliteDatabaseManager
): GetRelation {
    const repository = createSqliteRelationRepository(
        databaseManager.connection
    );

    return new GetRelation(repository);
}
