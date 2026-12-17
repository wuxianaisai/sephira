import type { EventBus } from "@sephira/core";

import type { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";

import { InMemoryEventBus } from "../events/in-memory-event-bus.js";

import { createTaskUseCase } from "../factories/create-task-use-case.js";
import { createUpdateTaskUseCase } from "../factories/update-task-use-case.js";
import { createDeleteTaskUseCase } from "../factories/delete-task-use-case.js";
import { createGetTaskUseCase } from "../factories/get-task-use-case.js";
import { createListTasksUseCase } from "../factories/list-tasks-use-case.js";

import { createProjectUseCase } from "../factories/create-project-use-case.js";
import { createUpdateProjectUseCase } from "../factories/update-project-use-case.js";
import { createDeleteProjectUseCase } from "../factories/delete-project-use-case.js";
import { createGetProjectUseCase } from "../factories/get-project-use-case.js";
import { createListProjectsUseCase } from "../factories/list-projects-use-case.js";

import { createRelationUseCase } from "../factories/create-relation-use-case.js";
import { createDeleteRelationUseCase } from "../factories/delete-relation-use-case.js";
import { createGetRelationUseCase } from "../factories/get-relation-use-case.js";
import { createListRelationsUseCase } from "../factories/list-relations-use-case.js";

export function createSephiraApplication(
    databaseManager: NodeSqliteDatabaseManager,
    eventBus: EventBus = new InMemoryEventBus()
) {
    return {
        eventBus,

        tasks: {
            create: createTaskUseCase(databaseManager, eventBus),
            update: createUpdateTaskUseCase(databaseManager, eventBus),
            delete: createDeleteTaskUseCase(databaseManager, eventBus),
            get: createGetTaskUseCase(databaseManager),
            list: createListTasksUseCase(databaseManager)
        },

        projects: {
            create: createProjectUseCase(databaseManager, eventBus),
            update: createUpdateProjectUseCase(databaseManager, eventBus),
            delete: createDeleteProjectUseCase(databaseManager, eventBus),
            get: createGetProjectUseCase(databaseManager),
            list: createListProjectsUseCase(databaseManager)
        },

        relations: {
            create: createRelationUseCase(databaseManager, eventBus),
            delete: createDeleteRelationUseCase(databaseManager, eventBus),
            get: createGetRelationUseCase(databaseManager),
            list: createListRelationsUseCase(databaseManager)
        }
    };
}
