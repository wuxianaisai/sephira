import { Goal } from "@sephira/core";
import type { Database } from "sql.js";

import { SqliteEntityRepository } from "./sqlite-entity-repository.js";

import {
    deserializeGoal,
    serializeGoal
} from "../serializers/goal-serializer.js";

export function createSqliteGoalRepository(
    database: Database
): SqliteEntityRepository<Goal> {
    return new SqliteEntityRepository<Goal>(
        database,
        deserializeGoal,
        serializeGoal,
        "goal"
    );
}