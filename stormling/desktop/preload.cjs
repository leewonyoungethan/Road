const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', { load: () => ipcRenderer.sendSync('load'), save: (s) => ipcRenderer.send('save', String(s)), achieve: (id) => ipcRenderer.send('achieve', String(id)), quit: () => ipcRenderer.send('quit') });
