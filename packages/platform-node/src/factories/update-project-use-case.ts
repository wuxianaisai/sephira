import {
    UpdateProject,
    SystemClock
} from "@sephira/core";
import { createSqliteProjectRepository } from "@sephira/storage-sqlite";
import type { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";

export function createUpdateProjectUseCase(
    databaseManager: NodeSqliteDatabaseManager
): UpdateProject {
    const repository = createSqliteProjectRepository(
        databaseManager.connection
    );

    const clock = new SystemClock();

    return new UpdateProject(
        repository,
        databaseManager.unitOfWork,
        clock
    );
}