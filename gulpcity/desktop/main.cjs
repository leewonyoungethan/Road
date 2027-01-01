// Electron shell: window, save file, Steam achievements.
const { app, BrowserWindow, ipcMain, Menu, shell } = require('electron');
const fs = require('fs'), path = require('path');
if (!app.requestSingleInstanceLock()) app.quit();
app.commandLine.appendSwitch('force_high_performance_gpu'); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
const dir = () => path.join(app.getPath('userData'), 'saves'), file = () => path.join(dir(), 'gulpcity.json');
let steam = null;
try {
  const id = Number(JSON.parse(fs.readFileSync(path.join(__dirname, 'steam.json'), 'utf8')).appId);
  if (id) { const sw = require('steamworks.js'); if (app.isPackaged && sw.restartAppIfNecessary(id)) app.quit(); else { steam = sw.init(id); sw.electronEnableSteamOverlay(); } }
} catch (e) { console.warn('Steam is off:', e.message); steam = null; }
ipcMain.on('save:load', (e) => { let out = null; for (const f of [file(), file() + '.bak', path.join(app.getPath('appData'), 'Titanling', 'saves', 'titanling.json')]) { try { const s = fs.readFileSync(f, 'utf8'); JSON.parse(s); out = s; break; } catch { /* try the backup */ } } e.returnValue = out; });
ipcMain.on('save:write', (e, s) => { try { JSON.parse(s); fs.mkdirSync(dir(), { recursive: true }); const f = file(); fs.writeFileSync(f + '.tmp', s); try { fs.copyFileSync(f, f + '.bak'); } catch { /* first save */ } fs.renameSync(f + '.tmp', f); } catch (err) { console.error('save failed', err.message); } });
ipcMain.on('ach', (e, k) => { try { steam?.achievement.activate('ACH_' + String(k).toUpperCase()); } catch { /* offline */ } });
ipcMain.on('quit', () => app.quit());
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  const smoke = process.argv.includes('--smoke');
  const w = new BrowserWindow({ width: 1280, height: 720, minWidth: 800, minHeight: 450, fullscreen: !smoke && !process.argv.includes('--windowed'), backgroundColor: '#20143a', title: 'Gulp City', icon: path.join(__dirname, 'icon.png'), show: false, webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false } });
  w.once('ready-to-show', () => w.show()); w.loadFile(path.join(__dirname, 'game', 'index.html'));
  w.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && (i.key === 'F11' || (i.key === 'Enter' && i.alt))) { w.setFullScreen(!w.isFullScreen()); e.preventDefault(); } });
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', (e) => e.preventDefault());
  app.on('second-instance', () => { if (w.isMinimized()) w.restore(); w.focus(); });
  if (smoke) setTimeout(async () => { await w.webContents.executeJavaScript("window.desktop.save(window.desktop.load() || '{}')"); await new Promise((r) => setTimeout(r, 300)); console.log('SMOKE', await w.webContents.executeJavaScript('JSON.stringify({ready:!!window.ready,desktop:!!window.desktop,title:document.title})'), 'save file', fs.existsSync(file())); app.quit(); }, 15000);
});
app.on('window-all-closed', () => app.quit());
