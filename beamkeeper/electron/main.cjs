// Desktop shell: one window, a JSON save (for Steam Auto-Cloud) and an optional Steam connection.
const { app, BrowserWindow, ipcMain, Menu, shell } = require('electron');
const fs = require('fs'), path = require('path');

const root = path.join(__dirname, '..'), smoke = process.argv.includes('--smoke');
app.setName('BEAMKEEPER');
// A fixed folder, so the Auto-Cloud path in Steamworks never changes. Keep this name.
app.setPath('userData', process.env.BEAMKEEPER_DATA || path.join(app.getPath('appData'), 'BEAMKEEPER'));
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

// Steam is used only once a real app ID is set in package.json ("steamAppId").
let steam = null;
const appId = Number(require('../package.json').steamAppId) || 0;
if (appId && !smoke) {
  try {
    const sw = require('steamworks.js');
    if (app.isPackaged && sw.restartAppIfNecessary(appId)) app.exit(0);
    steam = sw.init(appId); sw.electronEnableSteamOverlay();
  } catch (e) { console.warn('Steam unavailable:', e.message); }
}

const file = () => path.join(app.getPath('userData'), 'save.json');
function load() {
  for (const f of [file(), file() + '.bak']) {
    try { const t = fs.readFileSync(f, 'utf8'); JSON.parse(t); return t; } catch { /* missing or damaged: try the backup */ }
  }
  return null;
}
function store(text) {
  const f = file(), tmp = f + '.tmp';
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(tmp, text);
  try { JSON.parse(fs.readFileSync(f, 'utf8')); fs.copyFileSync(f, f + '.bak'); } catch { /* nothing good to back up */ }
  fs.renameSync(tmp, f);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  let win = null, pending = null, timer = null;
  const flush = () => { clearTimeout(timer); timer = null; if (pending === null) return; try { store(pending); pending = null; } catch (e) { console.error('Save failed:', e.message); } };
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  ipcMain.on('load', (e) => { e.returnValue = pending ?? load(); });
  ipcMain.on('store', (_, text) => { if (typeof text !== 'string') return; pending = text; timer ||= setTimeout(flush, 400); });
  ipcMain.on('achieve', (_, id) => { try { const a = steam?.achievement; if (a && !a.isActivated(String(id))) a.activate(String(id)); } catch (e) { console.warn('Achievement:', e.message); } });
  ipcMain.on('quit', () => app.quit());
  ipcMain.on('fullscreen', () => win?.setFullScreen(!win.isFullScreen()));
  app.on('before-quit', flush);
  app.on('window-all-closed', () => { flush(); app.quit(); });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'windowMenu' }]) : null);
    win = new BrowserWindow({
      width: 1600, height: 900, minWidth: 960, minHeight: 540, show: false, backgroundColor: '#050b14', fullscreen: !smoke, autoHideMenuBar: true,
      icon: path.join(root, 'steam/icon.png'),
      webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: !smoke },
    });
    win.once('ready-to-show', () => win.show());
    win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
    win.webContents.on('will-navigate', (e) => e.preventDefault());
    win.webContents.on('before-input-event', (e, i) => {
      if (i.type === 'keyDown' && (i.key === 'F11' || (i.alt && i.key === 'Enter'))) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    });
    win.loadFile(path.join(root, 'dist/index.html'));
    if (smoke) selfTest(win);
  });

  // npm run desktop -- --smoke : checks that the page, the bridge and the save file work, then exits.
  async function selfTest(w) {
    const errors = []; w.webContents.on('console-message', (e) => { if (e.level === 'error') errors.push(e.message); });
    await new Promise((r) => w.webContents.once('did-finish-load', r)); await new Promise((r) => setTimeout(r, 4000));
    const page = await w.webContents.executeJavaScript('({ bridge: Object.keys(window.steamBridge || {}), game: !!window.__bk, quit: !!document.querySelector("[data-a=quit]") })');
    await w.webContents.executeJavaScript('window.steamBridge.store(JSON.stringify(window.__bk.S))');
    await new Promise((r) => setTimeout(r, 900));
    const saved = fs.existsSync(file()) && !!JSON.parse(fs.readFileSync(file(), 'utf8')).meta;
    const ok = page.game && page.quit && saved && !errors.length;
    console.log('SMOKE', ok ? 'OK' : 'FAILED', JSON.stringify({ ...page, saved, errors })); app.exit(ok ? 0 : 1);
  }
}
