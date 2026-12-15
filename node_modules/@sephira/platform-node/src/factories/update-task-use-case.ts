import { SystemClock, UpdateTask } from "@sephira/core";
import { createSqliteTaskRepository } from "@sephira/storage-sqlite";
import { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";

export function createUpdateTaskUseCase(
    databaseManager: NodeSqliteDatabaseManager
): UpdateTask {
    const repository = createSqliteTaskRepository(databaseManager.connection);
    const clock = new SystemClock();

    return new UpdateTask(repository, databaseManager.unitOfWork, clock);
}