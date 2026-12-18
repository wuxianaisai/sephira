let electron = require("electron");
let node_path = require("node:path");
// electron/main.ts
function createWindow() {
	const mainWindow = new electron.BrowserWindow({
		width: 1440,
		height: 900,
		minWidth: 1e3,
		minHeight: 700,
		show: false,
		backgroundColor: "#0A0A0A",
		webPreferences: {
			preload: (0, node_path.join)(__dirname, "../preload/index.cjs"),
			contextIsolation: true,
			nodeIntegration: false,
			sandbox: true
		}
	});
	mainWindow.once("ready-to-show", () => {
		mainWindow.show();
	});
	mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
	if (process.env.ELECTRON_RENDERER_URL) mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
	else mainWindow.loadFile((0, node_path.join)(__dirname, "../renderer/index.html"));
}
electron.ipcMain.handle("app:get-version", () => {
	return electron.app.getVersion();
});
electron.app.whenReady().then(() => {
	createWindow();
	electron.app.on("activate", () => {
		if (electron.BrowserWindow.getAllWindows().length === 0) createWindow();
	});
});
electron.app.on("window-all-closed", () => {
	if (process.platform !== "darwin") electron.app.quit();
});
