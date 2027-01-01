const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', { quit: () => ipcRenderer.send('quit'), fullscreen: () => ipcRenderer.send('fullscreen'), achieve: id => ipcRenderer.send('achieve', String(id)) });
