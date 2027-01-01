const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('steamBridge', {
  load: () => ipcRenderer.sendSync('load'),
  store: (text) => ipcRenderer.send('store', text),
  achieve: (id) => ipcRenderer.send('achieve', id),
  quit: () => ipcRenderer.send('quit'),
  fullscreen: () => ipcRenderer.send('fullscreen'),
});
