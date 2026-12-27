import { ListGoals } from "@sephira/core";
import { createSqliteGoalRepository } from "@sephira/storage-sqlite";

import type { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";

export function createListGoalsUseCase(
    databaseManager: NodeSqliteDatabaseManager
): ListGoals {
    const repository = createSqliteGoalRepository(
        databaseManager.connection
    );

    return new ListGoals(repository);
}