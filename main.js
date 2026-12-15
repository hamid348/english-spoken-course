const { app, BrowserWindow, ipcMain, protocol, net } = require('electron');
const { pathToFileURL } = require('url');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);
const path = require('path');
let autoUpdater = null;
try { autoUpdater = require('electron-updater').autoUpdater; } catch (e) {}
let mainWindow = null;
let updateDownloaded = false;

function sendStatus(data) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('update:status', data);
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280, height: 860, minWidth: 900, minHeight: 620,
    title: 'English Spoken Course - By Hamid Raza',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js')
    }
  });
  mainWindow.loadURL('app://-/index.html');
  mainWindow.webContents.session.setPermissionRequestHandler((wc, permission, callback) => {
    callback(permission === 'media' || permission === 'microphone');
  });
  return mainWindow;
}

function setupUpdater() {
  if (!autoUpdater) return;
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('checking-for-update', () => sendStatus({ status: 'checking' }));
  autoUpdater.on('update-available', (info) => sendStatus({ status: 'available', version: info.version }));
  autoUpdater.on('update-not-available', (info) => sendStatus({ status: 'not-available', version: info.version }));
  autoUpdater.on('download-progress', (p) => sendStatus({ status: 'downloading', percent: Math.round(p.percent) }));
  autoUpdater.on('update-downloaded', (info) => {
    updateDownloaded = true;
    sendStatus({ status: 'downloaded', version: info.version });
  });
  autoUpdater.on('error', (err) => sendStatus({ status: 'error', message: String(err && err.message || err) }));
}

ipcMain.handle('app:getVersion', () => app.getVersion());
ipcMain.handle('update:check', async () => {
  if (!autoUpdater || !app.isPackaged) return { status: 'error', message: 'Updates work in the installed Windows app.' };
  try {
    const result = await autoUpdater.checkForUpdates();
    const latest = result && result.updateInfo && result.updateInfo.version;
    if (latest && latest !== app.getVersion()) return { status: 'available', version: latest };
    return { status: 'not-available', version: app.getVersion() };
  } catch (err) {
    return { status: 'error', message: String(err && err.message || err) };
  }
});
ipcMain.handle('update:download', async () => {
  if (!autoUpdater || !app.isPackaged) return;
  await autoUpdater.downloadUpdate();
});
ipcMain.handle('update:install', () => {
  if (autoUpdater && updateDownloaded) autoUpdater.quitAndInstall();
});

app.whenReady().then(() => {
  protocol.handle('app', (request) => {
    const url = new URL(request.url);
    const filePath = path.join(__dirname, decodeURIComponent(url.pathname));
    return net.fetch(pathToFileURL(filePath).toString());
  });
  setupUpdater();
  createWindow();
  if (autoUpdater && app.isPackaged) {
    setTimeout(() => { autoUpdater.checkForUpdates().catch(() => {}); }, 4000);
  }
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
