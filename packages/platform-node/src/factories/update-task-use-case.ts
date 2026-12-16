import {
    SystemClock,
    UpdateTask,
    UuidV7Generator
} from "@sephira/core";

import type { EventBus } from "@sephira/core";

import { createSqliteTaskRepository } from "@sephira/storage-sqlite";

import { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";
import { NodeRandomSource } from "../random/node-random-source.js";

export function createUpdateTaskUseCase(
    databaseManager: NodeSqliteDatabaseManager,
    eventBus?: EventBus
): UpdateTask {
    const repository = createSqliteTaskRepository(
        databaseManager.connection
    );

    const clock = new SystemClock();

    const idGenerator = new UuidV7Generator(
        clock,
        new NodeRandomSource()
    );

    return new UpdateTask(
        repository,
        databaseManager.unitOfWork,
        clock,
        idGenerator,
        eventBus
    );
}
