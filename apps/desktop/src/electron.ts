export type TaskStatus =
    | 'todo'
    | 'in_progress'
    | 'completed'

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

export interface SephiraAPI {
    getAppVersion(): Promise<string>
    listTasks(): Promise<TaskDTO[]>
    createTask(input: CreateTaskInput): Promise<TaskDTO>
}

declare global {
    interface Window {
        sephira: SephiraAPI
    }
}
