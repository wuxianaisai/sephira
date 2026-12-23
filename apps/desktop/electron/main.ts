
import {
    app,
    BrowserWindow,
    dialog,
    ipcMain,
} from 'electron'

import { join } from 'node:path'

import {
    toEntityId,
} from '@sephira/core'

import type {
    EntityId,
    Project,
    ProjectStatus,
    TaskPriority,
    TaskStatus,
} from '@sephira/core'

import { createSephira } from '@sephira/platform-node'
import { defaultMigrations } from '@sephira/storage-sqlite'

const sephira = createSephira({
    databasePath: join(
        app.getPath('userData'),
        'sephira.sqlite',
    ),
    migrations: defaultMigrations,
})

interface TaskRecord {
    id: string
    title: string
    description: string
    status: TaskStatus
    priority: TaskPriority
    dueDate: string | null
    estimatedDurationSeconds: number | null
    createdAt: Date
    updatedAt: Date
}

interface FocusSessionRecord {
    id: string
    taskId: string | null
    startedAt: Date
    endedAt: Date
    durationSeconds: number
}

interface CreateTaskInput {
    title: string
    description?: string
    priority?: TaskPriority
    dueDate?: string | null
    estimatedDurationSeconds?: number | null
}

interface UpdateTaskInput {
    id: EntityId
    title?: string
    description?: string
    priority?: TaskPriority
    dueDate?: string | null
    estimatedDurationSeconds?: number | null
}

interface UpdateTaskStatusInput {
    id: EntityId
    status: TaskStatus
}

interface DeleteTaskInput {
    id: EntityId
}

interface CreateProjectInput {
    title: string
    description?: string
}

interface UpdateProjectInput {
    id: EntityId
    title?: string
    description?: string
    status?: ProjectStatus
}

interface DeleteProjectInput {
    id: EntityId
}

interface CreateFocusSessionInput {
    taskId?: EntityId | null
    startedAt: Date
    endedAt: Date
    durationSeconds: number
}

function toTaskDto(task: TaskRecord) {
    return {
        id: task.id,
        title: task.title,
        description: task.description,
        status: task.status,
        priority: task.priority,
        dueDate: task.dueDate,
        estimatedDurationSeconds: task.estimatedDurationSeconds,
        createdAt: task.createdAt.toISOString(),
        updatedAt: task.updatedAt.toISOString(),
    }
}

function toProjectDto(project: Project) {
    return {
        id: project.id,
        title: project.title,
        description: project.description ?? '',
        status: project.status,
        createdAt: project.createdAt.toISOString(),
        updatedAt: project.updatedAt.toISOString(),
    }
}

function toFocusSessionDto(session: FocusSessionRecord) {
    return {
        id: session.id,
        taskId: session.taskId,
        startedAt: session.startedAt.toISOString(),
        endedAt: session.endedAt.toISOString(),
        durationSeconds: session.durationSeconds,
    }
}

function parseObject(value: unknown): Record<string, unknown> {
    if (
        typeof value !== 'object' ||
        value === null ||
        Array.isArray(value)
    ) {
        throw new Error('Invalid input')
    }

    return value as Record<string, unknown>
}

function parseTaskId(value: unknown): EntityId {
    const input = parseObject(value)

    if (
        typeof input.id !== 'string' ||
        input.id.trim().length === 0
    ) {
        throw new Error('Task ID is required')
    }

    return toEntityId(input.id.trim())
}

function parseProjectId(value: unknown): EntityId {
    const input = parseObject(value)

    if (
        typeof input.id !== 'string' ||
        input.id.trim().length === 0
    ) {
        throw new Error('Project ID is required')
    }

    return toEntityId(input.id.trim())
}

function parseProjectStatus(value: unknown): ProjectStatus {
    if (
        value !== 'active' &&
        value !== 'on_hold' &&
        value !== 'completed' &&
        value !== 'archived'
    ) {
        throw new Error('Invalid project status')
    }

    return value
}

function parseEstimatedDurationSeconds(
    value: unknown,
): number | null {
    if (value === undefined || value === null) {
        return null
    }

    if (
        typeof value !== 'number' ||
        !Number.isSafeInteger(value) ||
        value <= 0
    ) {
        throw new Error(
            'Estimated duration must be null or a positive safe integer',
        )
    }

    return value
}

function parseTaskPriority(value: unknown): TaskPriority {
    if (
        value !== 'low' &&
        value !== 'medium' &&
        value !== 'high' &&
        value !== 'urgent'
    ) {
        throw new Error('Invalid task priority')
    }

    return value
}

function parseDueDate(value: unknown): string | null {
    if (value === undefined || value === null || value === '') {
        return null
    }

    if (
        typeof value !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        throw new Error('Due date must use YYYY-MM-DD format')
    }

    const date = new Date(`${value}T00:00:00.000Z`)

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
    ) {
        throw new Error('Invalid due date')
    }

    return value
}

function parseCreateTaskInput(value: unknown): CreateTaskInput {
    const input = parseObject(value)

    if (
        typeof input.title !== 'string' ||
        input.title.trim().length === 0
    ) {
        throw new Error('Task title is required')
    }

    if (
        input.description !== undefined &&
        typeof input.description !== 'string'
    ) {
        throw new Error('Task description must be a string')
    }

    return {
        title: input.title.trim(),
        description: typeof input.description === 'string'
            ? input.description.trim()
            : undefined,
        priority: input.priority === undefined
            ? 'medium'
            : parseTaskPriority(input.priority),
        dueDate: parseDueDate(input.dueDate),
        estimatedDurationSeconds: parseEstimatedDurationSeconds(
            input.estimatedDurationSeconds,
        ),
    }
}

function parseUpdateTaskInput(value: unknown): UpdateTaskInput {
    const input = parseObject(value)

    const id = parseTaskId(input)

    const result: UpdateTaskInput = {
        id,
    }

    if (input.title !== undefined) {
        if (
            typeof input.title !== 'string' ||
            input.title.trim().length === 0
        ) {
            throw new Error('Task title must be a non-empty string')
        }

        result.title = input.title.trim()
    }

    if (input.description !== undefined) {
        if (typeof input.description !== 'string') {
            throw new Error('Task description must be a string')
        }

        result.description = input.description.trim()
    }

    if (input.priority !== undefined) {
        result.priority = parseTaskPriority(input.priority)
    }

    if (input.dueDate !== undefined) {
        result.dueDate = parseDueDate(input.dueDate)
    }

    if (input.estimatedDurationSeconds !== undefined) {
        result.estimatedDurationSeconds =
            parseEstimatedDurationSeconds(
                input.estimatedDurationSeconds,
            )
    }

    if (
        result.title === undefined &&
        result.description === undefined &&
        result.priority === undefined &&
        result.dueDate === undefined &&
        result.estimatedDurationSeconds === undefined
    ) {
        throw new Error('At least one field must be provided')
    }

    return result
}

function parseUpdateTaskStatusInput(
    value: unknown,
): UpdateTaskStatusInput {
    const input = parseObject(value)

    const id = parseTaskId(input)

    if (
        input.status !== 'todo' &&
        input.status !== 'in_progress' &&
        input.status !== 'completed'
    ) {
        throw new Error('Invalid task status')
    }

    return {
        id,
        status: input.status,
    }
}

function parseDeleteTaskInput(value: unknown): DeleteTaskInput {
    return {
        id: parseTaskId(value),
    }
}

function parseCreateProjectInput(value: unknown): CreateProjectInput {
    const input = parseObject(value)

    if (
        typeof input.title !== 'string' ||
        input.title.trim().length === 0
    ) {
        throw new Error('Project title is required')
    }

    if (
        input.description !== undefined &&
        typeof input.description !== 'string'
    ) {
        throw new Error('Project description must be a string')
    }

    return {
        title: input.title.trim(),
        description: typeof input.description === 'string'
            ? input.description.trim()
            : undefined,
    }
}

function parseUpdateProjectInput(value: unknown): UpdateProjectInput {
    const input = parseObject(value)

    const result: UpdateProjectInput = {
        id: parseProjectId(input),
    }

    if (input.title !== undefined) {
        if (
            typeof input.title !== 'string' ||
            input.title.trim().length === 0
        ) {
            throw new Error('Project title must be a non-empty string')
        }

        result.title = input.title.trim()
    }

    if (input.description !== undefined) {
        if (typeof input.description !== 'string') {
            throw new Error('Project description must be a string')
        }

        result.description = input.description.trim()
    }

    if (input.status !== undefined) {
        result.status = parseProjectStatus(input.status)
    }

    if (
        result.title === undefined &&
        result.description === undefined &&
        result.status === undefined
    ) {
        throw new Error('At least one field must be provided')
    }

    return result
}

function parseDeleteProjectInput(value: unknown): DeleteProjectInput {
    return {
        id: parseProjectId(value),
    }
}

function parseIsoDate(value: unknown, fieldName: string): Date {
    if (typeof value !== 'string') {
        throw new Error(`${fieldName} must be an ISO date string`)
    }

    const date = new Date(value)

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString() !== value
    ) {
        throw new Error(`${fieldName} is invalid`)
    }

    return date
}

function parseCreateFocusSessionInput(
    value: unknown,
): CreateFocusSessionInput {
    const input = parseObject(value)

    let taskId: EntityId | null | undefined

    if (input.taskId === null) {
        taskId = null
    } else if (input.taskId !== undefined) {
        if (
            typeof input.taskId !== 'string' ||
            input.taskId.trim().length === 0
        ) {
            throw new Error('Task ID must be a non-empty string or null')
        }

        taskId = toEntityId(input.taskId.trim())
    }

    if (
        typeof input.durationSeconds !== 'number' ||
        !Number.isSafeInteger(input.durationSeconds) ||
        input.durationSeconds <= 0
    ) {
        throw new Error('Focus session duration must be a positive integer')
    }

    return {
        taskId,
        startedAt: parseIsoDate(input.startedAt, 'startedAt'),
        endedAt: parseIsoDate(input.endedAt, 'endedAt'),
        durationSeconds: input.durationSeconds,
    }
}

function registerIpcHandlers(): void {
    ipcMain.handle('app:get-version', () => {
        return app.getVersion()
    })

    ipcMain.handle('tasks:list', async () => {
        const tasks = await sephira.application.tasks.list.execute()

        return tasks.map((task) => toTaskDto(task))
    })

    ipcMain.handle(
        'tasks:create',
        async (_event, value: unknown) => {
            const input = parseCreateTaskInput(value)

            const task = await sephira.application.tasks.create.execute(
                input,
            )

            return toTaskDto(task)
        },
    )

    ipcMain.handle(
        'tasks:update',
        async (_event, value: unknown) => {
            const input = parseUpdateTaskInput(value)

            const task = await sephira.application.tasks.update.execute(
                input,
            )

            return toTaskDto(task)
        },
    )

    ipcMain.handle(
        'tasks:update-status',
        async (_event, value: unknown) => {
            const input = parseUpdateTaskStatusInput(value)

            const task = await sephira.application.tasks.update.execute(
                input,
            )

            return toTaskDto(task)
        },
    )

    ipcMain.handle(
        'tasks:delete',
        async (_event, value: unknown) => {
            const input = parseDeleteTaskInput(value)

            await sephira.application.tasks.delete.execute(input)
        },
    )

    ipcMain.handle('projects:list', async () => {
        const projects = await sephira.application.projects.list.execute()

        return projects.map((project) => toProjectDto(project))
    })

    ipcMain.handle(
        'projects:create',
        async (_event, value: unknown) => {
            const input = parseCreateProjectInput(value)

            const project = await sephira.application.projects.create.execute(
                input,
            )

            return toProjectDto(project)
        },
    )

    ipcMain.handle(
        'projects:update',
        async (_event, value: unknown) => {
            const input = parseUpdateProjectInput(value)

            const project = await sephira.application.projects.update.execute(
                input,
            )

            return toProjectDto(project)
        },
    )

    ipcMain.handle(
        'projects:delete',
        async (_event, value: unknown) => {
            const input = parseDeleteProjectInput(value)

            await sephira.application.projects.delete.execute(input)
        },
    )

    ipcMain.handle('focus-sessions:list', async () => {
        const sessions = await sephira.application.focusSessions.list.execute()

        return sessions.map((session) => toFocusSessionDto(session))
    })

    ipcMain.handle(
        'focus-sessions:create',
        async (_event, value: unknown) => {
            const input = parseCreateFocusSessionInput(value)

            const session = await sephira.application.focusSessions.create.execute(
                input,
            )

            return toFocusSessionDto(session)
        },
    )
}

function createWindow(): void {
    const mainWindow = new BrowserWindow({
        width: 1440,
        height: 900,
        minWidth: 1000,
        minHeight: 700,

        show: false,
        backgroundColor: '#0A0A0A',

        webPreferences: {
            preload: join(__dirname, '../preload/index.cjs'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
        },
    })

    mainWindow.once('ready-to-show', () => {
        mainWindow.show()
    })

    mainWindow.webContents.setWindowOpenHandler(() => ({
        action: 'deny',
    }))

    if (process.env.ELECTRON_RENDERER_URL) {
        void mainWindow.loadURL(
            process.env.ELECTRON_RENDERER_URL,
        )
    } else {
        void mainWindow.loadFile(
            join(__dirname, '../renderer/index.html'),
        )
    }
}

registerIpcHandlers()

let isQuitting = false
let shutdownPromise: Promise<void> | null = null

app.whenReady()
    .then(async () => {
        await sephira.start()

        createWindow()

        app.on('activate', () => {
            if (BrowserWindow.getAllWindows().length === 0) {
                createWindow()
            }
        })
    })
    .catch((error: unknown) => {
        const message = error instanceof Error
            ? error.message
            : String(error)

        dialog.showErrorBox(
            'Sephira — ошибка запуска',
            `Не удалось запустить приложение:\n\n${message}`,
        )

        app.quit()
    })

app.on('before-quit', (event) => {
    if (isQuitting) {
        return
    }

    event.preventDefault()

    if (!shutdownPromise) {
        shutdownPromise = sephira.stop()
            .catch((error: unknown) => {
                const message = error instanceof Error
                    ? error.message
                    : String(error)

                dialog.showErrorBox(
                    'Sephira — ошибка завершения',
                    `Ошибка при завершении работы:\n\n${message}`,
                )
            })
            .finally(() => {
                isQuitting = true
                app.quit()
            })
    }
})

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit()
    }
})
