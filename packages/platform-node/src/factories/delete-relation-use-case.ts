import { DeleteRelation } from "@sephira/core";
import { createSqliteRelationRepository } from "@sephira/storage-sqlite";
import type { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";

export function createDeleteRelationUseCase(
    databaseManager: NodeSqliteDatabaseManager
): DeleteRelation {
    const repository = createSqliteRelationRepository(
        databaseManager.connection
    );

    return new DeleteRelation(
        repository,
        databaseManager.unitOfWork
    );
}
