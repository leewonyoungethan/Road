const { app, BrowserWindow, ipcMain, shell } = require('electron');
const fs = require('node:fs'), path = require('node:path');
const pkg = require('../package.json');
const file = () => path.join(app.getPath('userData'), 'save.json');

// Steam is optional: with no app id, or no running client, the game simply plays without it.
let steam = null;
if (pkg.steam && pkg.steam.appId) {
  try { const sw = require('steamworks.js'); steam = sw.init(pkg.steam.appId); sw.electronEnableSteamOverlay(); } catch (e) { console.warn('Steam unavailable:', e.message); }
}
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  win = new BrowserWindow({ width: 1280, height: 720, minWidth: 800, minHeight: 450, backgroundColor: '#05070b', title: pkg.productName, icon: path.join(__dirname, '../store/icon.png'), autoHideMenuBar: true, show: false, fullscreen: !process.argv.includes('--windowed'), webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false } });
  win.setMenu(null); win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) e.preventDefault(); });
  win.loadFile(path.join(__dirname, '../dist/index.html'));
});
app.on('window-all-closed', () => app.quit());

const readSave = () => { for (const f of [file(), file() + '.bak']) { try { const s = fs.readFileSync(f, 'utf8'); JSON.parse(s); return s; } catch { /* try the backup, then start fresh */ } } return null; };
ipcMain.on('load', (e) => { e.returnValue = readSave(); }); // assigning returnValue sends the reply at once, so assign it exactly once
// Write to a temporary file first so a crash or power cut never leaves half a save behind.
ipcMain.on('save', (e, s) => { try { JSON.parse(s); const f = file(); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + '.tmp', s); if (fs.existsSync(f)) fs.copyFileSync(f, f + '.bak'); fs.renameSync(f + '.tmp', f); } catch (err) { console.error('Could not save:', err.message); } });
ipcMain.on('achievement', (e, id) => { try { steam?.achievement.activate(String(id)); } catch { /* not configured on Steam yet */ } });
ipcMain.on('fullscreen', () => win.setFullScreen(!win.isFullScreen()));
ipcMain.on('quit', () => app.quit());
