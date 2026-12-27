import {
    CreateGoal,
    SystemClock,
    UuidV7Generator
} from "@sephira/core";

import { createSqliteGoalRepository } from "@sephira/storage-sqlite";

import type { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";
import { NodeRandomSource } from "../random/node-random-source.js";

export function createGoalUseCase(
    databaseManager: NodeSqliteDatabaseManager
): CreateGoal {
    const repository = createSqliteGoalRepository(
        databaseManager.connection
    );

    const clock = new SystemClock();

    const idGenerator = new UuidV7Generator(
        clock,
        new NodeRandomSource()
    );

    return new CreateGoal(
        repository,
        databaseManager.unitOfWork,
        idGenerator,
        clock,
        databaseManager.outboxRepository
    );
}