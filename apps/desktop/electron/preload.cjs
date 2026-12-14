const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld(
  "printflow",
  Object.freeze({
    readDashboard: () => ipcRenderer.invoke("dashboard:read"),
    readModel: () => ipcRenderer.invoke("design:model"),
    readRuntime: () => ipcRenderer.invoke("design:runtime"),
    generateCaption: (request) => ipcRenderer.invoke("design:caption", request),
    printPdf: (bytes) => ipcRenderer.invoke("design:print-preview", bytes),
  }),
);
