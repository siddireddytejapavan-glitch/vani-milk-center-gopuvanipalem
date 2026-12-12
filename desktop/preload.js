const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('vaniDesktop', {
  printReceipt: () => ipcRenderer.invoke('print-receipt'),
  platform: process.platform,
});
