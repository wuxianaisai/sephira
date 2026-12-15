import { ListTasks } from "@sephira/core";
import { createSqliteTaskRepository } from "@sephira/storage-sqlite";
import { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";

export function createListTasksUseCase(
    databaseManager: NodeSqliteDatabaseManager
): ListTasks {
    const repository = createSqliteTaskRepository(databaseManager.connection);

    return new ListTasks(repository);
}