// Desktop shell: serves the game files over a private app:// scheme, no network access needed.
const {app,BrowserWindow,protocol,ipcMain,net,shell}=require('electron'),path=require('path'),fs=require('fs'),{pathToFileURL}=require('url');
const root=app.isPackaged?path.join(process.resourcesPath,'game'):path.join(__dirname,'..');
protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
app.commandLine.appendSwitch('force_high_performance_gpu');app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required');
if(!app.requestSingleInstanceLock())app.quit();
let win;
const stateFile=()=>path.join(app.getPath('userData'),'window.json');
const load=()=>{try{return JSON.parse(fs.readFileSync(stateFile(),'utf8'))}catch{return{full:true}}};
app.whenReady().then(()=>{
  protocol.handle('app',req=>{const p=path.normalize(path.join(root,decodeURIComponent(new URL(req.url).pathname)));if(p!==root&&!p.startsWith(root+path.sep))return new Response('',{status:403});return net.fetch(pathToFileURL(p).toString())});
  const s=load();
  win=new BrowserWindow({width:1600,height:900,minWidth:960,minHeight:540,fullscreen:!!s.full&&!process.env.MW_WINDOWED,backgroundColor:'#3f9be8',autoHideMenuBar:true,show:false,title:'Mountains Walk',webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,sandbox:true,backgroundThrottling:false}});
  win.removeMenu();win.once('ready-to-show',()=>win.show());
  win.webContents.setWindowOpenHandler(({url})=>{if(/^https:/.test(url))shell.openExternal(url);return{action:'deny'}});
  win.webContents.on('will-navigate',e=>e.preventDefault());
  win.webContents.on('before-input-event',(e,i)=>{if(i.type==='keyDown'&&(i.key==='F11'||i.alt&&i.key==='Enter')){toggle();e.preventDefault()}});
  win.loadURL('app://game/index.html');
});
const toggle=()=>{const f=!win.isFullScreen();win.setFullScreen(f);try{fs.writeFileSync(stateFile(),JSON.stringify({full:f}))}catch{}};
ipcMain.on('quit',()=>app.quit());ipcMain.on('full',toggle);
app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
app.on('window-all-closed',()=>app.quit());
