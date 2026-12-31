const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  load: () => ipcRenderer.sendSync('load'), save: (s) => ipcRenderer.send('save', s), achievement: (id) => ipcRenderer.send('achievement', id), fullscreen: () => ipcRenderer.send('fullscreen'), quit: () => ipcRenderer.send('quit'),
});
