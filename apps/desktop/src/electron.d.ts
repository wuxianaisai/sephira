export interface SephiraAPI {
    getAppVersion(): Promise<string>
}

declare global {
    interface Window {
        sephira: SephiraAPI
    }
}
