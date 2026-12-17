import type { Migration } from "./migration.js";

import { initialSchemaMigration } from "./001-initial-schema.js";
import { relationsMigration } from "./relations-migration.js";
import { outboxMigration } from "./outbox-migration.js";

export const defaultMigrations: readonly Migration[] = Object.freeze([
  initialSchemaMigration,
  relationsMigration,
  outboxMigration
]);

export { initialSchemaMigration } from "./001-initial-schema.js";
export { relationsMigration } from "./relations-migration.js";
export { outboxMigration } from "./outbox-migration.js";
