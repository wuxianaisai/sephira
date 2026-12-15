import { ListProjects } from "@sephira/core";
import { createSqliteProjectRepository } from "@sephira/storage-sqlite";
import type { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";

export function createListProjectsUseCase(
  databaseManager: NodeSqliteDatabaseManager
): ListProjects {
  const repository = createSqliteProjectRepository(
    databaseManager.connection
  );

  return new ListProjects(repository);
}