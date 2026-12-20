const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld(
  "printflow",
  Object.freeze({
    readDashboard: () => ipcRenderer.invoke("dashboard:read"),
    readBusiness: () => ipcRenderer.invoke("business:read"),
    businessCommand: (command) => ipcRenderer.invoke("business:command",command),
    readModel: () => ipcRenderer.invoke("design:model"),
    readRuntime: () => ipcRenderer.invoke("design:runtime"),
    generateCaption: (request) => ipcRenderer.invoke("design:caption", request),
    printPdf: (bytes) => ipcRenderer.invoke("design:print-preview", bytes),
    saveChequePdf: (request) => ipcRenderer.invoke("cheque:save-pdf",request),
    startJobCamera:()=>ipcRenderer.invoke('jobs:camera-start'),
    stopJobCamera:()=>ipcRenderer.invoke('jobs:camera-stop'),
  }),
);
