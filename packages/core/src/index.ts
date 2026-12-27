export {
  success,
  failure,
  isSuccess,
  isFailure
} from "./shared/result.js";

export type {
  Result,
  Success,
  Failure
} from "./shared/result.js";

export {
  DomainError,
  ValidationError,
  NotFoundError,
  AlreadyExistsError,
  OperationFailedError
} from "./shared/errors.js";

export type {
  ErrorCode
} from "./shared/errors.js";

export {
  toEntityId
} from "./shared/identity.js";

export type {
  EntityId,
  IdGenerator
} from "./shared/identity.js";

export {
  SystemClock,
  FixedClock
} from "./shared/clock.js";

export type {
  Clock
} from "./shared/clock.js";

export {
  Entity
} from "./domain/entities/entity.js";

export type {
  EntityProps,
  EntityType
} from "./domain/entities/entity.js";


export {
  DomainEvent
} from "./domain/events/domain-event.js";

export type {
  DomainEventProps
} from "./domain/events/domain-event.js";

export {
  TaskCreatedEvent
} from "./domain/events/task-created.event.js";

export {
  type EventBus,
  type EventHandler
} from "./application/ports/event-bus.js";

export type {
  Repository
} from "./application/ports/repository.js";

export type {
  UnitOfWork
} from "./application/ports/unit-of-work.js";

export {
  UuidV7Generator
} from "./shared/uuid-v7.js";

export type {
  RandomSource
} from "./shared/random.js";

export { Task } from "./domain/entities/task.js";

export type {
  TaskProps,
  TaskStatus,
  TaskPriority
} from "./domain/entities/task.js";

export { CreateTask } from "./application/use-cases/create-task.js";

export type {
  CreateTaskInput
} from "./application/use-cases/create-task.js";

export { UpdateTask } from "./application/use-cases/update-task.js";

export type {
  UpdateTaskInput
} from "./application/use-cases/update-task.js";

export { DeleteTask } from "./application/use-cases/delete-task.js";

export type {
  DeleteTaskInput
} from "./application/use-cases/delete-task.js";

export { GetTask } from "./application/use-cases/get-task.js";
export type { GetTaskInput } from "./application/use-cases/get-task.js";

export { ListTasks } from "./application/use-cases/list-tasks.js";

export {
  assertNonEmptyString,
  assertOptionalString
} from "./shared/validation.js";

export { executeWithResult } from "./application/utils/execute-with-result.js";

export { Project } from "./domain/entities/project.js";
export type {
  ProjectProps,
  ProjectStatus
} from "./domain/entities/project.js";

export { CreateProject } from "./application/use-cases/create-project.js";
export type { CreateProjectInput } from "./application/use-cases/create-project.js";

export { UpdateProject } from "./application/use-cases/update-project.js";
export type { UpdateProjectInput } from "./application/use-cases/update-project.js";

export { DeleteProject } from "./application/use-cases/delete-project.js";
export type { DeleteProjectInput } from "./application/use-cases/delete-project.js";

export { GetProject } from "./application/use-cases/get-project.js";
export type { GetProjectInput } from "./application/use-cases/get-project.js";

export { ListProjects } from "./application/use-cases/list-projects.js";

export { Relation } from "./domain/entities/relation.js";
export type { RelationProps } from "./domain/entities/relation.js";

export { CreateRelation } from "./application/use-cases/create-relation.js";
export type { CreateRelationInput } from "./application/use-cases/create-relation.js";

export { GetRelation } from "./application/use-cases/get-relation.js";
export type { GetRelationInput } from "./application/use-cases/get-relation.js";

export { ListRelations } from "./application/use-cases/list-relations.js";
export type { ListRelationsInput } from "./application/use-cases/list-relations.js";

export { DeleteRelation } from "./application/use-cases/delete-relation.js";
export type { DeleteRelationInput } from "./application/use-cases/delete-relation.js";

export type {
  RelationRepository,
  RelationFilters
} from "./application/ports/relation-repository.js";

export { ProjectCreatedEvent } from "./domain/events/project-created.event.js";

export { TaskUpdatedEvent } from "./domain/events/task-updated.event.js";

export { ProjectUpdatedEvent } from "./domain/events/project-updated.event.js";

export { TaskDeletedEvent } from "./domain/events/task-deleted.event.js";

export { ProjectDeletedEvent } from "./domain/events/project-deleted.event.js";

export {
  RelationCreatedEvent
} from "./domain/events/relation-created.event.js";

export {
  RelationDeletedEvent
} from "./domain/events/relation-deleted.event.js";

export {
  serializeDomainEvent,
  deserializeDomainEvent
} from "./domain/events/domain-event-serializer.js";

export type {
  SerializedDomainEvent
} from "./domain/events/serialized-domain-event.js";

export type {
  OutboxRepository,
  OutboxMessage,
  RecordOutboxFailureInput
} from "./application/ports/outbox-repository.js";

export { FocusSession } from "./domain/entities/focus-session.js";

export type {
  FocusSessionProps
} from "./domain/entities/focus-session.js";

export type {
  FocusSessionRepository
} from "./application/ports/focus-session-repository.js";

export {
  CreateFocusSession
} from "./application/use-cases/create-focus-session.js";

export type {
  CreateFocusSessionInput
} from "./application/use-cases/create-focus-session.js";

export {
  ListFocusSessions
} from "./application/use-cases/list-focus-sessions.js";

export {
  CompleteTaskTree,
  TASK_SUBTASK_RELATION_TYPE
} from "./application/use-cases/complete-task-tree.js";

export type {
  CompleteTaskTreeInput
} from "./application/use-cases/complete-task-tree.js";

export { Goal } from "./domain/entities/goal.js";

export type {
  GoalProps,
  GoalStatus
} from "./domain/entities/goal.js";

export { GoalCreatedEvent } from "./domain/events/goal-created.event.js";
export { GoalUpdatedEvent } from "./domain/events/goal-updated.event.js";
export { GoalDeletedEvent } from "./domain/events/goal-deleted.event.js";

export { CreateGoal } from "./application/use-cases/create-goal.js";
export type { CreateGoalInput } from "./application/use-cases/create-goal.js";

export { UpdateGoal } from "./application/use-cases/update-goal.js";
export type { UpdateGoalInput } from "./application/use-cases/update-goal.js";

export { DeleteGoal } from "./application/use-cases/delete-goal.js";
export type { DeleteGoalInput } from "./application/use-cases/delete-goal.js";

export { GetGoal } from "./application/use-cases/get-goal.js";
export type { GetGoalInput } from "./application/use-cases/get-goal.js";

export { ListGoals } from "./application/use-cases/list-goals.js";