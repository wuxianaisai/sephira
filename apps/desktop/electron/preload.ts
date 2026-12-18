import {
    contextBridge,
    ipcRenderer,
} from 'electron'

import type {
    CreateTaskInput,
    DeleteTaskInput,
    SephiraAPI,
    UpdateTaskStatusInput,
} from '../src/electron.ts'

const sephiraAPI: SephiraAPI = {
    getAppVersion: () => {
        return ipcRenderer.invoke('app:get-version')
    },

    listTasks: () => {
        return ipcRenderer.invoke('tasks:list')
    },

    createTask: (input: CreateTaskInput) => {
        return ipcRenderer.invoke('tasks:create', input)
    },

    updateTaskStatus: (input: UpdateTaskStatusInput) => {
        return ipcRenderer.invoke('tasks:update-status', input)
    },

    deleteTask: (input: DeleteTaskInput) => {
        return ipcRenderer.invoke('tasks:delete', input)
    },
}

contextBridge.exposeInMainWorld('sephira', sephiraAPI)
