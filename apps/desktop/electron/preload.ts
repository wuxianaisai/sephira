import {
    contextBridge,
    ipcRenderer,
} from 'electron'

import type {
    CompleteTaskTreeInput,
    CreateFocusSessionInput,
    CreateGoalInput,
    CreateProjectInput,
    CreateRelationInput,
    CreateTaskInput,
    DeleteGoalInput,
    DeleteProjectInput,
    DeleteRelationInput,
    DeleteTaskInput,
    GetGoalInput,
    ListRelationsInput,
    SephiraAPI,
    UpdateGoalInput,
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

    listGoals: () => {
        return ipcRenderer.invoke('goals:list')
    },

    getGoal: (input: GetGoalInput) => {
        return ipcRenderer.invoke('goals:get', input)
    },

    createGoal: (input: CreateGoalInput) => {
        return ipcRenderer.invoke('goals:create', input)
    },

    updateGoal: (input: UpdateGoalInput) => {
        return ipcRenderer.invoke('goals:update', input)
    },

    deleteGoal: (input: DeleteGoalInput) => {
        return ipcRenderer.invoke('goals:delete', input)
    },

    listRelations: (input?: ListRelationsInput) => {
        return ipcRenderer.invoke('relations:list', input)
    },

    createRelation: (input: CreateRelationInput) => {
        return ipcRenderer.invoke('relations:create', input)
    },

    deleteRelation: (input: DeleteRelationInput) => {
        return ipcRenderer.invoke('relations:delete', input)
    },

    listFocusSessions: () => {
        return ipcRenderer.invoke('focus-sessions:list')
    },

    createFocusSession: (input: CreateFocusSessionInput) => {
        return ipcRenderer.invoke('focus-sessions:create', input)
    },

    completeTaskTree: (input: CompleteTaskTreeInput) => {
        return ipcRenderer.invoke('tasks:complete-tree', input)
    },
}

contextBridge.exposeInMainWorld('sephira', sephiraAPI)