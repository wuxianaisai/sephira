import {
    CreateFocusSession,
    SystemClock,
    UuidV7Generator
} from "@sephira/core";

import {
    createSqliteFocusSessionRepository,
    createSqliteTaskRepository
} from "@sephira/storage-sqlite";

import { NodeRandomSource } from "../random/node-random-source.js";
import { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";

export function createFocusSessionUseCase(
    databaseManager: NodeSqliteDatabaseManager
): CreateFocusSession {
    const clock = new SystemClock();

    const idGenerator = new UuidV7Generator(
        clock,
        new NodeRandomSource()
    );

    const focusSessionRepository = createSqliteFocusSessionRepository(
        databaseManager.connection
    );

    const taskRepository = createSqliteTaskRepository(
        databaseManager.connection
    );

    return new CreateFocusSession(
        focusSessionRepository,
        taskRepository,
        databaseManager.unitOfWork,
        idGenerator,
        clock
    );
}
