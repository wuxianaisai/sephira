import {
    GetTask
} from "@sephira/core";

import {
    createSqliteTaskRepository
} from "@sephira/storage-sqlite";

import {
    NodeSqliteDatabaseManager
} from "../database/node-sqlite-database-manager.js";

export function createGetTaskUseCase(
    databaseManager: NodeSqliteDatabaseManager
): GetTask {
    const taskRepository = createSqliteTaskRepository(
        databaseManager.connection
    );

    return new GetTask(taskRepository);
}
