const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld(
  "printflow",
  Object.freeze({ readDashboard: () => ipcRenderer.invoke("dashboard:read") }),
);
