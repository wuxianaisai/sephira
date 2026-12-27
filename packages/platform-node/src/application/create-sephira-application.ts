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

import { createFocusSessionUseCase } from "../factories/create-focus-session-use-case.js";
import { createListFocusSessionsUseCase } from "../factories/list-focus-sessions-use-case.js";

import { createCompleteTaskTreeUseCase } from "../factories/complete-task-tree-use-case.js";

import { createGoalUseCase } from "../factories/create-goal-use-case.js";
import { createUpdateGoalUseCase } from "../factories/update-goal-use-case.js";
import { createDeleteGoalUseCase } from "../factories/delete-goal-use-case.js";
import { createGetGoalUseCase } from "../factories/get-goal-use-case.js";
import { createListGoalsUseCase } from "../factories/list-goals-use-case.js";

export function createSephiraApplication(
    databaseManager: NodeSqliteDatabaseManager,
    eventBus: EventBus = new InMemoryEventBus()
) {
    return {
        eventBus,

        tasks: {
            create: createTaskUseCase(databaseManager),
            update: createUpdateTaskUseCase(databaseManager),
            delete: createDeleteTaskUseCase(databaseManager),
            get: createGetTaskUseCase(databaseManager),
            list: createListTasksUseCase(databaseManager),
            completeTree: createCompleteTaskTreeUseCase(databaseManager)
        },

        projects: {
            create: createProjectUseCase(databaseManager),
            update: createUpdateProjectUseCase(databaseManager),
            delete: createDeleteProjectUseCase(databaseManager),
            get: createGetProjectUseCase(databaseManager),
            list: createListProjectsUseCase(databaseManager)
        },

        goals: {
            create: createGoalUseCase(databaseManager),
            update: createUpdateGoalUseCase(databaseManager),
            delete: createDeleteGoalUseCase(databaseManager),
            get: createGetGoalUseCase(databaseManager),
            list: createListGoalsUseCase(databaseManager)
        },

        relations: {
            create: createRelationUseCase(databaseManager),
            delete: createDeleteRelationUseCase(databaseManager),
            get: createGetRelationUseCase(databaseManager),
            list: createListRelationsUseCase(databaseManager)
        },

        focusSessions: {
            create: createFocusSessionUseCase(databaseManager),
            list: createListFocusSessionsUseCase(databaseManager)
        }
    };
}
