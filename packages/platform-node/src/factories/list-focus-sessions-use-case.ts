import { ListFocusSessions } from "@sephira/core";
import {
    createSqliteFocusSessionRepository
} from "@sephira/storage-sqlite";

import { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";

export function createListFocusSessionsUseCase(
    databaseManager: NodeSqliteDatabaseManager
): ListFocusSessions {
    const repository = createSqliteFocusSessionRepository(
        databaseManager.connection
    );

    return new ListFocusSessions(repository);
}
