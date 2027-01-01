// Desktop shell. Loads the single-file game, keeps the save in the user data folder, and talks to Steam when it is available.
const { app, BrowserWindow, ipcMain, shell, Menu } = require('electron'); const path = require('node:path'), fs = require('node:fs');
const APP_ID = Number(process.env.STEAM_APP_ID || readAppId()); let win, steam = null;
function readAppId() { try { return fs.readFileSync(path.join(__dirname, '..', 'steam_appid.txt'), 'utf8').trim(); } catch { return 0; } }
if (APP_ID) try { const sw = require('steamworks.js'); if (sw.restartAppIfNecessary?.(APP_ID) && app.isPackaged) app.exit(0); steam = sw.init(APP_ID); sw.electronEnableSteamOverlay(); } catch (e) { console.warn('Steam is not available:', e.message); }
if (!app.requestSingleInstanceLock()) app.quit();
app.setName('ONE STROKE'); app.commandLine.appendSwitch('force_high_performance_gpu'); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
const cfgFile = () => path.join(app.getPath('userData'), 'window.json'); const cfg = () => { try { return JSON.parse(fs.readFileSync(cfgFile(), 'utf8')); } catch { return { full: true }; } };
app.whenReady().then(() => {
  Menu.setApplicationMenu(null); const c = cfg(), test = process.argv.includes('--selftest');
  win = new BrowserWindow({ width: 1280, height: 720, minWidth: 800, minHeight: 450, fullscreen: c.full !== false && !test, backgroundColor: '#f4ead4', show: false, title: 'ONE STROKE', icon: path.join(__dirname, '..', 'assets', 'icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, devTools: !app.isPackaged } });
  win.once('ready-to-show', () => win.show()); win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; }); win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && (k.key === 'F11' || (k.key === 'Enter' && k.alt))) { toggle(); e.preventDefault(); } });
  if (test) setTimeout(async () => { const r = await win.webContents.executeJavaScript('({title:document.title,screen:document.querySelector(".layer").innerText.slice(0,80),desktop:!!window.desktop,lost:__app.r.lost||false})'); fs.writeFileSync(process.env.SELFTEST_PNG || 'selftest.png', (await win.webContents.capturePage()).toPNG()); console.log('SELFTEST ' + JSON.stringify(r)); app.exit(0); }, 6000);
});
const toggle = () => { const f = !win.isFullScreen(); win.setFullScreen(f); try { fs.writeFileSync(cfgFile(), JSON.stringify({ full: f })); } catch { /* read-only profile */ } };
ipcMain.on('fullscreen', toggle); ipcMain.on('quit', () => app.quit()); ipcMain.on('achieve', (_, id) => { if (steam && /^[a-z0-9]{1,24}$/i.test(id)) try { steam.achievement.activate('ACH_' + id.toUpperCase()); } catch (e) { console.warn(e.message); } });
app.on('window-all-closed', () => app.quit());
