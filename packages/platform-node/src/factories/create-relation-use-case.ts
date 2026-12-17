import {
    CreateRelation,
    SystemClock,
    UuidV7Generator
} from "@sephira/core";

import { createSqliteRelationRepository } from "@sephira/storage-sqlite";
import { NodeRandomSource } from "../random/node-random-source.js";
import type { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";
import type { EventBus } from "@sephira/core";

export function createRelationUseCase(
    databaseManager: NodeSqliteDatabaseManager,
    eventBus?: EventBus
): CreateRelation {
    const clock = new SystemClock();

    const idGenerator = new UuidV7Generator(
        clock,
        new NodeRandomSource()
    );

    const repository = createSqliteRelationRepository(
        databaseManager.connection
    );

    return new CreateRelation(
        repository,
        databaseManager.unitOfWork,
        idGenerator,
        clock,
        eventBus
    );
}
