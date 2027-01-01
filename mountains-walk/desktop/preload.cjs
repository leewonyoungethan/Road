const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('desktop',{quit:()=>ipcRenderer.send('quit'),full:()=>ipcRenderer.send('full')});
