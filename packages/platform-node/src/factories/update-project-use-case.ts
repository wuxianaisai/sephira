import {
    SystemClock,
    UpdateProject,
    UuidV7Generator
} from "@sephira/core";

import type { EventBus } from "@sephira/core";

import { createSqliteProjectRepository } from "@sephira/storage-sqlite";

import { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";
import { NodeRandomSource } from "../random/node-random-source.js";

export function createUpdateProjectUseCase(
    databaseManager: NodeSqliteDatabaseManager,
    eventBus?: EventBus
): UpdateProject {
    const repository = createSqliteProjectRepository(
        databaseManager.connection
    );

    const clock = new SystemClock();

    const idGenerator = new UuidV7Generator(
        clock,
        new NodeRandomSource()
    );

    return new UpdateProject(
        repository,
        databaseManager.unitOfWork,
        clock,
        idGenerator,
        eventBus
    );
}
