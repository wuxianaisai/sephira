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
    createdAt: Date
    updatedAt: Date
}

interface CreateTaskInput {
    title: string
    description?: string
}

interface UpdateTaskStatusInput {
    id: EntityId
    status: TaskStatus
}

interface DeleteTaskInput {
    id: EntityId
}

function toTaskDto(task: TaskRecord) {
    return {
        id: task.id,
        title: task.title,
        description: task.description,
        status: task.status,
        createdAt: task.createdAt.toISOString(),
        updatedAt: task.updatedAt.toISOString(),
    }
}

function parseObject(value: unknown): Record<string, unknown> {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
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
    }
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
