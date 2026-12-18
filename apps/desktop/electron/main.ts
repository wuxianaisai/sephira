import {
    app,
    BrowserWindow,
    dialog,
    ipcMain,
} from 'electron'

import { join } from 'node:path'

import { createSephira } from '@sephira/platform-node'
import { defaultMigrations } from '@sephira/storage-sqlite'

const sephira = createSephira({
    databasePath: join(
        app.getPath('userData'),
        'sephira.sqlite',
    ),
    migrations: defaultMigrations,
})

let isQuitting = false
let shutdownPromise: Promise<void> | null = null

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

ipcMain.handle('app:get-version', () => {
    return app.getVersion()
})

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
