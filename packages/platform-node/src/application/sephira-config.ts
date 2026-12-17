import type { Migration } from "@sephira/storage-sqlite";
import type { EventBus } from "@sephira/core";

export interface SephiraConfig {
    databasePath: string;
    migrations: Migration[];
    eventBus?: EventBus;
}