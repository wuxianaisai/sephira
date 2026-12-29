export type TaskStatus = 'todo' | 'in_progress' | 'completed'

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'

export type ProjectStatus = 'active' | 'on_hold' | 'completed' | 'archived'

export type GoalStatus = 'active' | 'on_hold' | 'completed' | 'archived'

export interface TaskDTO {
    id: string
    title: string
    description: string
    status: TaskStatus
    priority: TaskPriority
    dueDate: string | null
    estimatedDurationSeconds: number | null
    createdAt: string
    updatedAt: string
}

export interface CreateTaskInput {
    title: string
    description?: string
    priority?: TaskPriority
    dueDate?: string | null
    estimatedDurationSeconds?: number | null
}

export interface UpdateTaskInput {
    id: string
    title?: string
    description?: string
    priority?: TaskPriority
    dueDate?: string | null
    estimatedDurationSeconds?: number | null
}

export interface UpdateTaskStatusInput {
    id: string
    status: TaskStatus
}

export interface DeleteTaskInput {
    id: string
}

export interface ProjectDTO {
    id: string
    title: string
    description: string
    status: ProjectStatus
    createdAt: string
    updatedAt: string
}

export interface CreateProjectInput {
    title: string
    description?: string
}

export interface UpdateProjectInput {
    id: string
    title?: string
    description?: string
    status?: ProjectStatus
}

export interface DeleteProjectInput {
    id: string
}

export interface GoalDTO {
    id: string
    title: string
    description: string
    status: GoalStatus
    targetDate: string | null
    createdAt: string
    updatedAt: string
}

export interface CreateGoalInput {
    title: string
    description?: string
    targetDate?: string | null
}

export interface UpdateGoalInput {
    id: string
    title?: string
    description?: string
    status?: GoalStatus
    targetDate?: string | null
}

export interface GetGoalInput {
    id: string
}

export interface DeleteGoalInput {
    id: string
}

export interface RelationDTO {
    id: string
    sourceId: string
    targetId: string
    type: string
    createdAt: string
}

export interface CreateRelationInput {
    sourceId: string
    targetId: string
    type: string
}

export interface ListRelationsInput {
    entityId?: string
    type?: string
}

export interface DeleteRelationInput {
    id: string
}

export interface FocusSessionDTO {
    id: string
    taskId: string | null
    startedAt: string
    endedAt: string
    durationSeconds: number
}

export interface CreateFocusSessionInput {
    taskId?: string | null
    startedAt: string
    endedAt: string
    durationSeconds: number
}

export interface CompleteTaskTreeInput {
    id: string
}

export interface SephiraAPI {
    getAppVersion(): Promise<string>

    listTasks(): Promise<TaskDTO[]>

    createTask(input: CreateTaskInput): Promise<TaskDTO>

    updateTask(input: UpdateTaskInput): Promise<TaskDTO>

    updateTaskStatus(
        input: UpdateTaskStatusInput,
    ): Promise<TaskDTO>

    deleteTask(input: DeleteTaskInput): Promise<void>

    listProjects(): Promise<ProjectDTO[]>

    createProject(input: CreateProjectInput): Promise<ProjectDTO>

    updateProject(input: UpdateProjectInput): Promise<ProjectDTO>

    deleteProject(input: DeleteProjectInput): Promise<void>

    listGoals(): Promise<GoalDTO[]>

    getGoal(input: GetGoalInput): Promise<GoalDTO>

    createGoal(input: CreateGoalInput): Promise<GoalDTO>

    updateGoal(input: UpdateGoalInput): Promise<GoalDTO>

    deleteGoal(input: DeleteGoalInput): Promise<void>

    listRelations(
        input?: ListRelationsInput,
    ): Promise<RelationDTO[]>

    createRelation(
        input: CreateRelationInput,
    ): Promise<RelationDTO>

    deleteRelation(
        input: DeleteRelationInput,
    ): Promise<void>

    listFocusSessions(): Promise<FocusSessionDTO[]>

    createFocusSession(
        input: CreateFocusSessionInput,
    ): Promise<FocusSessionDTO>

    completeTaskTree(
        input: CompleteTaskTreeInput,
    ): Promise<TaskDTO[]>
}

declare global {
    interface Window {
        sephira: SephiraAPI
    }
}