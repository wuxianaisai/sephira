import { DeleteTask } from "@sephira/core";
import { createSqliteTaskRepository } from "@sephira/storage-sqlite";
import { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";

export function createDeleteTaskUseCase(
    databaseManager: NodeSqliteDatabaseManager
): DeleteTask {
    const repository = createSqliteTaskRepository(databaseManager.connection);

    return new DeleteTask(repository, databaseManager.unitOfWork);
}