import {
    DeleteProject,
    SystemClock,
    UuidV7Generator
} from "@sephira/core";

import type { EventBus } from "@sephira/core";

import { createSqliteProjectRepository } from "@sephira/storage-sqlite";

import { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";
import { NodeRandomSource } from "../random/node-random-source.js";

export function createDeleteProjectUseCase(
    databaseManager: NodeSqliteDatabaseManager,
    eventBus?: EventBus
): DeleteProject {
    const repository = createSqliteProjectRepository(
        databaseManager.connection
    );

    const clock = new SystemClock();

    const idGenerator = new UuidV7Generator(
        clock,
        new NodeRandomSource()
    );

    return new DeleteProject(
        repository,
        databaseManager.unitOfWork,
        clock,
        idGenerator,
        eventBus
    );
}
