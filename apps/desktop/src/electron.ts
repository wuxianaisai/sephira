export type TaskStatus = 'todo' | 'in_progress' | 'completed'

export interface TaskDTO {
    id: string
    title: string
    description: string
    status: TaskStatus
    createdAt: string
    updatedAt: string
}

export interface CreateTaskInput {
    title: string
    description?: string
}

export interface UpdateTaskStatusInput {
    id: string
    status: TaskStatus
}

export interface DeleteTaskInput {
    id: string
}

export interface SephiraAPI {
    getAppVersion(): Promise<string>

    listTasks(): Promise<TaskDTO[]>

    createTask(input: CreateTaskInput): Promise<TaskDTO>

    updateTaskStatus(
        input: UpdateTaskStatusInput,
    ): Promise<TaskDTO>

    deleteTask(input: DeleteTaskInput): Promise<void>
}

declare global {
    interface Window {
        sephira: SephiraAPI
    }
}
