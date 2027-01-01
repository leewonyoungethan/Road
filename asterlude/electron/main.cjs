// Desktop shell: serves the game over app://, keeps saves as files, and talks to Steam when it is there.
const { app, BrowserWindow, protocol, net, ipcMain, dialog, shell, session } = require('electron');
const path = require('node:path'), fs = require('node:fs'), { pathToFileURL } = require('node:url');
const root = path.join(__dirname, '..'), pkg = require('../package.json');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();

let steam = null, win = null;
try { const id = Number(process.env.STEAM_APP_ID) || pkg.steamAppId; if (id) { const sw = require('steamworks.js'); steam = sw.init(id); sw.electronEnableSteamOverlay(); } } catch (e) { console.warn('Steam unavailable:', e.message); }

const dir = () => path.join(app.getPath('userData'), 'saves');
const file = k => path.join(dir(), String(k).replace(/[^a-z]/g, '') + '.json');
const load = k => { for (const f of [file(k), file(k) + '.bak']) try { const t = fs.readFileSync(f, 'utf8'); JSON.parse(t); return t; } catch { /* try the backup */ } return null; };
ipcMain.on('read', (e, k) => { e.returnValue = load(k); }); // assigning returnValue sends the reply, so assign once
ipcMain.on('write', (e, k, t) => { try { fs.mkdirSync(dir(), { recursive: true }); const f = file(k); fs.writeFileSync(f + '.tmp', t); if (fs.existsSync(f)) fs.copyFileSync(f, f + '.bak'); fs.renameSync(f + '.tmp', f); e.returnValue = true; } catch (x) { console.error('save failed', x); e.returnValue = false; } });
ipcMain.on('remove', (e, k) => { for (const f of [file(k), file(k) + '.bak']) try { fs.unlinkSync(f); } catch { /* already gone */ } e.returnValue = true; });
ipcMain.on('fullscreen', (_, v) => win?.setFullScreen(!!v)); ipcMain.on('quit', () => app.quit());
ipcMain.on('achieve', (_, id) => { try { steam?.achievement.activate('ACH_' + String(id).toUpperCase()); } catch (x) { console.warn(x.message); } });
ipcMain.handle('png', async (_, name, url) => { const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('pictures'), path.basename(name)), filters: [{ name: 'PNG', extensions: ['png'] }] }); if (r.canceled) return false; await fs.promises.writeFile(r.filePath, Buffer.from(url.split(',')[1], 'base64')); return true; });

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.whenReady().then(() => {
  protocol.handle('app', req => { const p = path.normalize(path.join(root, decodeURIComponent(new URL(req.url).pathname))); if (p !== root && !p.startsWith(root + path.sep)) return new Response('', { status: 403 }); return net.fetch(pathToFileURL(p).toString()); });
  session.defaultSession.setPermissionRequestHandler((_, perm, cb) => cb(perm === 'fullscreen'));
  win = new BrowserWindow({ width: 1600, height: 900, minWidth: 960, minHeight: 540, backgroundColor: '#050818', show: false, autoHideMenuBar: true, icon: path.join(__dirname, 'icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false } });
  win.removeMenu(); win.once('ready-to-show', () => win.show()); win.loadURL('app://game/index.html');
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; }); win.webContents.on('will-navigate', (e, u) => { if (!u.startsWith('app://game/')) e.preventDefault(); });
  if (process.env.ASTER_SMOKE) win.webContents.once('did-finish-load', () => setTimeout(async () => { const r = await win.webContents.executeJavaScript('JSON.stringify({screen:app.screen,native:!!window.asterNative,hdr:app.r.hdr,title:[...document.querySelectorAll("#center [data-act]")].map(e=>e.dataset.act),wins:app.meta.totals.wins,saved:(asterNative.write("probe","[7]"),asterNative.read("probe")==="[7]"),gone:(asterNative.remove("probe"),asterNative.read("probe")===null)})'); console.log('SMOKE', r); fs.writeFileSync(process.env.ASTER_SMOKE, (await win.webContents.capturePage()).toPNG()); app.quit(); }, 5000));
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } }); app.on('window-all-closed', () => app.quit());
