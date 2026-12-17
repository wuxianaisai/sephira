import type { Migration } from "@sephira/storage-sqlite";
import type { EventBus } from "@sephira/core";

export interface SephiraConfig {
    databasePath: string;
    migrations: readonly Migration[];
    eventBus?: EventBus;
    outboxPollingIntervalMs?: number;
}