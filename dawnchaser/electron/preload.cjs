const { contextBridge, ipcRenderer: r } = require('electron');
contextBridge.exposeInMainWorld('desktop', { load: () => r.sendSync('load'), save: s => r.send('save', s), achieve: id => r.send('achieve', id), quit: () => r.send('quit'), fullscreen: () => r.send('fullscreen') });
