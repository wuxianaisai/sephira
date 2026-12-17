import {
    DeleteRelation,
    SystemClock,
    UuidV7Generator
} from "@sephira/core";

import type { EventBus } from "@sephira/core";

import { createSqliteRelationRepository } from "@sephira/storage-sqlite";

import { NodeRandomSource } from "../random/node-random-source.js";
import type { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";

export function createDeleteRelationUseCase(
    databaseManager: NodeSqliteDatabaseManager,
    eventBus?: EventBus
): DeleteRelation {
    const clock = new SystemClock();

    const idGenerator = new UuidV7Generator(
        clock,
        new NodeRandomSource()
    );

    const repository = createSqliteRelationRepository(
        databaseManager.connection
    );

    return new DeleteRelation(
        repository,
        databaseManager.unitOfWork,
        clock,
        idGenerator,
        eventBus
    );
}