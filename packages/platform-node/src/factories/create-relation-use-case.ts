import {
    CreateRelation,
    SystemClock,
    UuidV7Generator
} from "@sephira/core";

import { createSqliteRelationRepository } from "@sephira/storage-sqlite";

import { NodeRandomSource } from "../random/node-random-source.js";

import type {
    NodeSqliteDatabaseManager
} from "../database/node-sqlite-database-manager.js";

export function createRelationUseCase(
    databaseManager: NodeSqliteDatabaseManager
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
        databaseManager.outboxRepository
    );
}
