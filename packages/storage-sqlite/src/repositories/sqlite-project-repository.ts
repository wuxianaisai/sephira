import { Project } from "@sephira/core";
import type { Database } from "sql.js";
import { SqliteEntityRepository } from "./sqlite-entity-repository.js";
import {
    deserializeProject,
    serializeProject
} from "../serializers/project-serializer.js";

export function createSqliteProjectRepository(
    database: Database
): SqliteEntityRepository<Project> {
    return new SqliteEntityRepository<Project>(
        database,
        deserializeProject,
        serializeProject,
        "project"
    );
}