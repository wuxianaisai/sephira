import { contextBridge, ipcRenderer } from "electron"

import type {
    CreateTaskInput,
    SephiraAPI,
    TaskDTO,
} from "../src/electron.ts"

const sephiraAPI: SephiraAPI = {
    getAppVersion: (): Promise<string> => {
        return ipcRenderer.invoke('app:get-version')
    },

    listTasks: (): Promise<TaskDTO[]> => {
        return ipcRenderer.invoke('tasks:list')
    },

    createTask: (input: CreateTaskInput): Promise<TaskDTO> => {
        return ipcRenderer.invoke('tasks:create', input)
    },
}

contextBridge.exposeInMainWorld('sephira', sephiraAPI)
