const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('appUpdater', {
  getVersion: () => ipcRenderer.invoke('app:getVersion'),
  check: () => ipcRenderer.invoke('update:check'),
  download: () => ipcRenderer.invoke('update:download'),
  install: () => ipcRenderer.invoke('update:install'),
  onStatus: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on('update:status', listener);
    return () => ipcRenderer.removeListener('update:status', listener);
  }
});
