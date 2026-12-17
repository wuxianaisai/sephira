import { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";

import { SephiraApplicationLifecycle } from "./sephira-application-lifecycle.js";

import type { SephiraConfig } from "./sephira-config.js";

export function createSephira(config: SephiraConfig) {
    const databaseManager = new NodeSqliteDatabaseManager(
        config.databasePath,
        config.migrations
    );

    return new SephiraApplicationLifecycle(
        databaseManager,
        config.eventBus,
        config.outboxPollingIntervalMs
    );
}