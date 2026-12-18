import { contextBridge, ipcRenderer } from 'electron'

const sephiraAPI = {
    getAppVersion: (): Promise<string> => {
        return ipcRenderer.invoke('app:get-version')
    },
}

contextBridge.exposeInMainWorld('sephira', sephiraAPI)
