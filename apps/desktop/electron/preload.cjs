const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld(
  "printflow",
  Object.freeze({
    readDashboard: () => ipcRenderer.invoke("dashboard:read"),
    readPos: () => ipcRenderer.invoke("pos:read"),
    savePosProduct: (request) => ipcRenderer.invoke("pos:save-product", request),
    adjustPosStock: (request) => ipcRenderer.invoke("pos:adjust-stock", request),
    checkoutPos: (request) => ipcRenderer.invoke("pos:checkout", request),
    readModel: () => ipcRenderer.invoke("design:model"),
    readRuntime: () => ipcRenderer.invoke("design:runtime"),
    generateCaption: (request) => ipcRenderer.invoke("design:caption", request),
    printPdf: (bytes) => ipcRenderer.invoke("design:print-preview", bytes),
  }),
);
