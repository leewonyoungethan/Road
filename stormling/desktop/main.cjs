// Desktop shell: a locked-down full-screen window around game/index.html, a file-based save, and Steam achievements when Steam is running.
const { app, BrowserWindow, ipcMain, Menu } = require('electron'), fs = require('fs'), path = require('path');
const windowed = process.argv.includes('--windowed'), shot = (process.argv.find((a) => a.startsWith('--shot=')) || '').slice(7);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); app.commandLine.appendSwitch('force_high_performance_gpu'); app.commandLine.appendSwitch('ignore-gpu-blocklist');

let steam = null; // put the Steam app id in steam_appid.txt next to the executable (or launch from Steam)
try { const f = [path.join(path.dirname(process.execPath), 'steam_appid.txt'), path.join(__dirname, 'steam_appid.txt')].find((p) => fs.existsSync(p)); const id = +(process.env.SteamAppId || (f && fs.readFileSync(f, 'utf8').trim()) || 0); if (id) { const sw = require('steamworks.js'); steam = sw.init(id); sw.electronEnableSteamOverlay(); } } catch (e) { console.warn('Steam unavailable, running without it:', e.message); }

// One small JSON file, written atomically with a backup. Point Steam Auto-Cloud at this folder.
const dir = () => path.join(app.getPath('userData'), 'save'), file = () => path.join(dir(), 'save.json');
const read = () => { for (const p of [file(), file() + '.bak']) try { const s = fs.readFileSync(p, 'utf8'); JSON.parse(s); return s; } catch { /* try the backup, then start fresh */ } return null; };
ipcMain.on('load', (e) => { e.returnValue = read(); });
ipcMain.on('save', (e, s) => { try { JSON.parse(s); fs.mkdirSync(dir(), { recursive: true }); if (fs.existsSync(file())) fs.copyFileSync(file(), file() + '.bak'); fs.writeFileSync(file() + '.tmp', s); fs.renameSync(file() + '.tmp', file()); } catch (err) { console.error('save failed', err); } });
ipcMain.on('achieve', (e, id) => { try { if (steam && /^[a-z0-9_]{1,40}$/.test(id)) steam.achievement.activate('ACH_' + id.toUpperCase()); } catch (err) { console.warn('achievement', err.message); } });
ipcMain.on('quit', () => app.quit());

if (!app.requestSingleInstanceLock()) app.quit(); else app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  const w = new BrowserWindow({ width: 1280, height: 720, minWidth: 640, minHeight: 400, fullscreen: !windowed && !shot, title: 'STORMLING', backgroundColor: '#9fd8ff', show: false, icon: path.join(__dirname, 'icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false } });
  w.once('ready-to-show', () => w.show()); w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', (e) => e.preventDefault()); w.webContents.on('console-message', (e) => { if (e.level === 'error') console.error('[game]', e.message); });
  w.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && (i.key === 'F11' || (i.key === 'Enter' && i.alt))) { w.setFullScreen(!w.isFullScreen()); e.preventDefault(); } });
  app.on('second-instance', () => { if (w.isMinimized()) w.restore(); w.focus(); });
  w.loadFile(path.join(__dirname, 'game', 'index.html'));
  if (shot) setTimeout(async () => { fs.writeFileSync(shot, (await w.webContents.capturePage()).toPNG()); app.quit(); }, 15000);
});
app.on('window-all-closed', () => app.quit());
