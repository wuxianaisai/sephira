import {
    contextBridge,
    ipcRenderer,
} from 'electron'

import type {
    CreateFocusSessionInput,
    CreateProjectInput,
    CreateTaskInput,
    DeleteProjectInput,
    DeleteTaskInput,
    SephiraAPI,
    UpdateProjectInput,
    UpdateTaskInput,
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

    updateTask: (input: UpdateTaskInput) => {
        return ipcRenderer.invoke('tasks:update', input)
    },

    updateTaskStatus: (input: UpdateTaskStatusInput) => {
        return ipcRenderer.invoke('tasks:update-status', input)
    },

    deleteTask: (input: DeleteTaskInput) => {
        return ipcRenderer.invoke('tasks:delete', input)
    },

    listProjects: () => {
        return ipcRenderer.invoke('projects:list')
    },

    createProject: (input: CreateProjectInput) => {
        return ipcRenderer.invoke('projects:create', input)
    },

    updateProject: (input: UpdateProjectInput) => {
        return ipcRenderer.invoke('projects:update', input)
    },

    deleteProject: (input: DeleteProjectInput) => {
        return ipcRenderer.invoke('projects:delete', input)
    },

    listFocusSessions: () => {
        return ipcRenderer.invoke('focus-sessions:list')
    },

    createFocusSession: (input: CreateFocusSessionInput) => {
        return ipcRenderer.invoke('focus-sessions:create', input)
    },
}

contextBridge.exposeInMainWorld('sephira', sephiraAPI)
