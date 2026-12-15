import { GetProject } from "@sephira/core";
import { createSqliteProjectRepository } from "@sephira/storage-sqlite";
import type { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";

export function createGetProjectUseCase(
    databaseManager: NodeSqliteDatabaseManager
): GetProject {
    const repository = createSqliteProjectRepository(
        databaseManager.connection
    );

    return new GetProject(repository);
}