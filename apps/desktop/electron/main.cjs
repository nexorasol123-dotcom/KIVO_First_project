const { app, BrowserWindow, ipcMain, dialog, session } = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { openDatabase } = require("./database.cjs");
let database;
if (!app.isPackaged && process.env.PRINTFLOW_SMOKE_TEST === "1")
  app.setPath(
    "userData",
    path.join(app.getPath("temp"), `printflow-smoke-${process.pid}`),
  );
async function createWindow() {
  const page = path.join(__dirname, "../dist/index.html");
  const window = new BrowserWindow({
    width: 1480,
    height: 980,
    minWidth: 720,
    minHeight: 600,
    show: false,
    title: "PrintFlow AI",
    backgroundColor: "#f6f7fb",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  await window.loadFile(page);
  if (app.isPackaged || process.env.PRINTFLOW_SMOKE_TEST !== "1") window.show();
}
app.whenReady().then(async () => {
  try {
    session.defaultSession.setPermissionRequestHandler(
      (_contents, _permission, callback) => callback(false),
    );
    database = await openDatabase(app.getPath("userData"));
    const expected = pathToFileURL(
      path.join(__dirname, "../dist/index.html"),
    ).href;
    ipcMain.handle("dashboard:read", (event) => {
      if (
        event.senderFrame !== event.sender.mainFrame ||
        event.senderFrame.url.split("#")[0] !== expected
      )
        throw new Error("Untrusted dashboard request");
      return database.read();
    });
    await createWindow();
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) void createWindow();
    });
  } catch (error) {
    dialog.showErrorBox("PrintFlow startup failed", String(error));
    app.quit();
  }
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
app.on("will-quit", () => database?.close());
