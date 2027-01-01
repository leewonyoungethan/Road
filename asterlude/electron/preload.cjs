const { contextBridge, ipcRenderer: r } = require('electron');
contextBridge.exposeInMainWorld('asterNative', { read: k => r.sendSync('read', k), write: (k, t) => r.sendSync('write', k, t), remove: k => r.sendSync('remove', k), setFullscreen: v => r.send('fullscreen', v), achieve: id => r.send('achieve', id), savePNG: (n, u) => r.invoke('png', n, u), quit: () => r.send('quit') });
