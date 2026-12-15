const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('vaniDesktop', {
  printReceipt: () => ipcRenderer.invoke('print-receipt'),
  clearCacheAndReload: () => ipcRenderer.invoke('clear-cache-and-reload'),
  platform: process.platform,
});
