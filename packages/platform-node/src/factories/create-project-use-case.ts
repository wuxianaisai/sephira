import {
    CreateProject,
    SystemClock,
    UuidV7Generator
} from "@sephira/core";

import type { EventBus } from "@sephira/core";

import { NodeRandomSource } from "../random/node-random-source.js";

import {
    createSqliteProjectRepository
} from "@sephira/storage-sqlite";

import type {
    NodeSqliteDatabaseManager
} from "../database/node-sqlite-database-manager.js";

export function createProjectUseCase(
    databaseManager: NodeSqliteDatabaseManager,
    eventBus?: EventBus
): CreateProject {
    const repository = createSqliteProjectRepository(
        databaseManager.connection
    );

    const clock = new SystemClock();

    const idGenerator = new UuidV7Generator(
        clock,
        new NodeRandomSource()
    );

    return new CreateProject(
        repository,
        databaseManager.unitOfWork,
        idGenerator,
        clock,
        eventBus
    );
}