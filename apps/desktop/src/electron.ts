export type TaskStatus = 'todo' | 'in_progress' | 'completed'

export interface TaskDTO {
    id: string
    title: string
    description: string
    status: TaskStatus
    estimatedDurationSeconds: number | null
    createdAt: string
    updatedAt: string
}

export interface CreateTaskInput {
    title: string
    description?: string
    estimatedDurationSeconds?: number | null
}

export interface UpdateTaskInput {
    id: string
    title?: string
    description?: string
    estimatedDurationSeconds?: number | null
}

export interface UpdateTaskStatusInput {
    id: string
    status: TaskStatus
}

export interface DeleteTaskInput {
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

export interface SephiraAPI {
    getAppVersion(): Promise<string>

    listTasks(): Promise<TaskDTO[]>

    createTask(input: CreateTaskInput): Promise<TaskDTO>

    updateTask(input: UpdateTaskInput): Promise<TaskDTO>

    updateTaskStatus(
        input: UpdateTaskStatusInput,
    ): Promise<TaskDTO>

    deleteTask(input: DeleteTaskInput): Promise<void>

    listFocusSessions(): Promise<FocusSessionDTO[]>

    createFocusSession(
        input: CreateFocusSessionInput,
    ): Promise<FocusSessionDTO>
}

declare global {
    interface Window {
        sephira: SephiraAPI
    }
}