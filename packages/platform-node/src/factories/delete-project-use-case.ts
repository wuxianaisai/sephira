import {
    DeleteProject
} from "@sephira/core";
import { createSqliteProjectRepository } from "@sephira/storage-sqlite";
import type { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";

export function createDeleteProjectUseCase(
    databaseManager: NodeSqliteDatabaseManager
): DeleteProject {
    const repository = createSqliteProjectRepository(
        databaseManager.connection
    );

    return new DeleteProject(
        repository,
        databaseManager.unitOfWork
    );
}