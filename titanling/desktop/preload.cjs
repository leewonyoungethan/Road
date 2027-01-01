const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', { load: () => ipcRenderer.sendSync('save:load'), save: (s) => ipcRenderer.send('save:write', s), achieve: (k) => ipcRenderer.send('ach', k), quit: () => ipcRenderer.send('quit') });
