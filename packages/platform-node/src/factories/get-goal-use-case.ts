import { GetGoal } from "@sephira/core";
import { createSqliteGoalRepository } from "@sephira/storage-sqlite";

import type { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";

export function createGetGoalUseCase(
    databaseManager: NodeSqliteDatabaseManager
): GetGoal {
    const repository = createSqliteGoalRepository(
        databaseManager.connection
    );

    return new GetGoal(repository);
}