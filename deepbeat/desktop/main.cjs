// Desktop shell: serves the built page from a fixed app:// origin so saves persist between versions.
const { app, BrowserWindow, protocol, ipcMain, Menu } = require('electron'); const path = require('path'), fs = require('fs');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); app.commandLine.appendSwitch('force_high_performance_gpu'); if (process.platform === 'win32') app.commandLine.appendSwitch('in-process-gpu'); // lets the Steam overlay hook in
if (!app.requestSingleInstanceLock()) app.quit();
let win = null;
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  Menu.setApplicationMenu(null); const html = path.join(__dirname, '..', 'dist', 'index.html');
  protocol.handle('app', (req) => new URL(req.url).pathname === '/index.html' ? new Response(fs.readFileSync(html), { headers: { 'content-type': 'text/html; charset=utf-8' } }) : new Response('not found', { status: 404 }));
  const windowed = process.argv.includes('--windowed');
  win = new BrowserWindow({ width: 1280, height: 720, minWidth: 800, minHeight: 500, fullscreen: !windowed, backgroundColor: '#0c0a1c', show: false, title: 'DEEPBEAT', webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, spellcheck: false } });
  win.once('ready-to-show', () => win.show()); win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && (i.key === 'F11' || (i.key === 'Enter' && i.alt))) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  win.loadURL('app://deepbeat/index.html'); win.on('closed', () => { win = null; });
});
ipcMain.on('quit', () => app.quit()); app.on('window-all-closed', () => app.quit());
