export { SqliteDatabase } from "./database/sqlite-database.js";

export { MigrationRunner } from "./migrations/migration-runner.js";

export type { Migration } from "./migrations/migration.js";

export { SqliteEntityRepository } from "./repositories/sqlite-entity-repository.js";

export { SqliteUnitOfWork } from "./transactions/sqlite-unit-of-work.js";

export { createSqliteTaskRepository } from "./repositories/sqlite-task-repository.js";

export {
  serializeProject,
  deserializeProject
} from "./serializers/project-serializer.js";

export {
  createSqliteProjectRepository
} from "./repositories/sqlite-project-repository.js";

export {
  defaultMigrations,
  initialSchemaMigration,
  relationsMigration
} from "./migrations/index.js";

export {
  SqliteRelationRepository,
  createSqliteRelationRepository
} from "./repositories/sqlite-relation-repository.js";

export {
  serializeRelation,
  deserializeRelation
} from "./serializers/relation-serializer.js";

export {
  SqliteOutboxRepository,
  createSqliteOutboxRepository
} from "./repositories/sqlite-outbox-repository.js";

export { focusSessionsMigration } from "./migrations/focus-sessions-migration.js";

export {
  SqliteFocusSessionRepository,
  createSqliteFocusSessionRepository
} from "./repositories/sqlite-focus-session-repository.js";

export {
  serializeFocusSession,
  deserializeFocusSession
} from "./serializers/focus-session-serializer.js";

export {
  serializeGoal,
  deserializeGoal
} from "./serializers/goal-serializer.js";

export {
  createSqliteGoalRepository
} from "./repositories/sqlite-goal-repository.js";