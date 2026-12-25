const { app, BrowserWindow, ipcMain, shell, Menu, session } = require('electron'); const path = require('path'), fs = require('fs');
const root = path.join(__dirname, '..'); let win, steam = null;
// Steam: put your App ID in steam_appid.txt next to the executable (or launch through Steam). Without Steam the game simply runs on its own.
function initSteam() { try { const f = [path.join(path.dirname(process.execPath), 'steam_appid.txt'), path.join(root, 'steam_appid.txt')].find(fs.existsSync); const id = f ? Number(fs.readFileSync(f, 'utf8')) : undefined; const sw = require('steamworks.js'); steam = sw.init(id || undefined); sw.electronEnableSteamOverlay(); } catch (e) { steam = null; console.log('Steam not available:', e.message); } }
initSteam(); app.commandLine.appendSwitch('ignore-gpu-blocklist'); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); app.commandLine.appendSwitch('force_high_performance_gpu'); app.commandLine.appendSwitch('disable-component-update'); app.commandLine.appendSwitch('disable-background-networking');
const first = app.requestSingleInstanceLock(); if (!first) app.quit(); app.on('second-instance', () => { win?.restore(); win?.focus(); });
// One small JSON file, written atomically with a backup. Point Steam Cloud (Auto-Cloud) at this folder.
const file = () => path.join(app.getPath('userData'), 'save.json');
ipcMain.on('load', e => { for (const f of [file(), file() + '.bak']) try { const s = fs.readFileSync(f, 'utf8'); JSON.parse(s); e.returnValue = s; return; } catch { } e.returnValue = null; });
ipcMain.on('save', (_, s) => { try { if (typeof s !== 'string' || s.length > 1e6) return; JSON.parse(s); const f = file(); const h = fs.openSync(f + '.tmp', 'w'); fs.writeSync(h, s); fs.fsyncSync(h); fs.closeSync(h); if (fs.existsSync(f)) fs.copyFileSync(f, f + '.bak'); fs.renameSync(f + '.tmp', f); } catch (e) { console.error(e); } });
ipcMain.on('achieve', (_, id) => { try { if (/^[A-Z0-9_]+$/.test(id)) steam?.achievement.activate(id); } catch { } });
ipcMain.on('quit', () => app.quit()); ipcMain.on('fullscreen', () => win.setFullScreen(!win.isFullScreen()));
app.whenReady().then(() => {
  if (!first) return;
  session.defaultSession.setSpellCheckerEnabled(false); session.defaultSession.setSpellCheckerLanguages([]); // otherwise Chromium downloads a dictionary
  Menu.setApplicationMenu(null); win = new BrowserWindow({ width: 1600, height: 900, minWidth: 960, minHeight: 540, backgroundColor: '#05050c', title: 'DAWNCHASER', fullscreen: !process.argv.includes('--windowed'), show: false, icon: path.join(root, 'assets/icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, spellcheck: false } });
  win.loadFile(path.join(root, 'dist/index.html')); win.once('ready-to-show', () => win.show()); win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; }); win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && (i.key === 'F11' || i.alt && i.key === 'Enter')) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  if (process.argv.includes('--smoke')) win.webContents.once('did-finish-load', () => setTimeout(async () => { const r = await win.webContents.executeJavaScript(`(()=>{app.action('play');return JSON.stringify({mode:app.mode,desktop:!!window.desktop})})()`); await new Promise(r => setTimeout(r, 4000)); const s = await win.webContents.executeJavaScript(`(()=>{app.persist();return JSON.stringify({z:app.run.p.z,time:app.run.time})})()`); await new Promise(r => setTimeout(r, 500)); console.log('SMOKE', r, s, 'save:', fs.existsSync(file())); app.quit(); }, 2500));
});
app.on('window-all-closed', () => app.quit());
