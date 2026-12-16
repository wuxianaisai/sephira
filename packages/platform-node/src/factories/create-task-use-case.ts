import {
    CreateTask,
    SystemClock,
    UuidV7Generator
} from "@sephira/core";

import type { EventBus } from "@sephira/core";

import {
    createSqliteTaskRepository
} from "@sephira/storage-sqlite";

import { NodeRandomSource } from "../random/node-random-source.js";
import { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";

export function createTaskUseCase(
    databaseManager: NodeSqliteDatabaseManager,
    eventBus?: EventBus
): CreateTask {
    const clock = new SystemClock();

    const idGenerator = new UuidV7Generator(
        clock,
        new NodeRandomSource()
    );

    const taskRepository = createSqliteTaskRepository(
        databaseManager.connection
    );

    return new CreateTask(
        taskRepository,
        databaseManager.unitOfWork,
        idGenerator,
        clock,
        eventBus
    );
}
