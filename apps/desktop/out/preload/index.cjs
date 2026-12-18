let electron = require("electron");
// electron/preload.ts
electron.contextBridge.exposeInMainWorld("sephira", { getAppVersion: () => {
	return electron.ipcRenderer.invoke("app:get-version");
} });
