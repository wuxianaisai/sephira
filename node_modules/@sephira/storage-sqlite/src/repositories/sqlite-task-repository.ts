import { Task } from "@sephira/core";
import type { Database } from "sql.js";

import { SqliteEntityRepository } from "./sqlite-entity-repository.js";
import {
    deserializeTask,
    serializeTask
} from "../serializers/task-serializer.js";

export function createSqliteTaskRepository(
    database: Database
): SqliteEntityRepository<Task> {
    return new SqliteEntityRepository<Task>(
        database,
        deserializeTask,
        serializeTask,
        "task"
    );
}
