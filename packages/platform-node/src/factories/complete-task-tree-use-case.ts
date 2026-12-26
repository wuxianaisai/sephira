import {
    CompleteTaskTree,
    SystemClock,
    UuidV7Generator
} from "@sephira/core";

import {
    createSqliteRelationRepository,
    createSqliteTaskRepository
} from "@sephira/storage-sqlite";

import type { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";
import { NodeRandomSource } from "../random/node-random-source.js";

export function createCompleteTaskTreeUseCase(
    databaseManager: NodeSqliteDatabaseManager
): CompleteTaskTree {
    const taskRepository = createSqliteTaskRepository(
        databaseManager.connection
    );

    const relationRepository = createSqliteRelationRepository(
        databaseManager.connection
    );

    const clock = new SystemClock();

    const idGenerator = new UuidV7Generator(
        clock,
        new NodeRandomSource()
    );

    return new CompleteTaskTree(
        taskRepository,
        relationRepository,
        databaseManager.unitOfWork,
        clock,
        idGenerator,
        databaseManager.outboxRepository
    );
}