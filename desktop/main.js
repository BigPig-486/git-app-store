'use strict';
/**
 * Git App-Store 电脑版（Electron）
 * 无边框自定义窗口：标题栏按钮、滚动条、菜单全部由网页层绘制，进程侧只负责窗口行为。
 */
const { app, BrowserWindow, ipcMain, shell, Menu, session } = require('electron');
const path = require('path');
const fs = require('fs');

const SERVER_URL = process.env.GAS_SERVER || 'https://your-server.example.com';
let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 880,
    minWidth: 900,
    minHeight: 620,
    title: 'Git App-Store',
    backgroundColor: '#FFF8F2',
    frame: false,
    titleBarStyle: 'hidden',
    thickFrame: false,
    roundedCorners: true,
    autoHideMenuBar: true,
    show: false,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false
    }
  });

  mainWindow.loadURL(SERVER_URL);
  mainWindow.once('ready-to-show', () => mainWindow.show());

  const sendMaxState = () => {
    if (!mainWindow) return;
    mainWindow.webContents.executeJavaScript(
      `window.__gasMaximized && window.__gasMaximized(${mainWindow.isMaximized()});`
    ).catch(() => {});
  };
  mainWindow.on('maximize', sendMaxState);
  mainWindow.on('unmaximize', sendMaxState);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) {
      mainWindow.webContents.executeJavaScript(
        `window.postMessage({type:'gas-nav', url:${JSON.stringify(url)}}, '*');`
      ).catch(() => {});
      return { action: 'deny' };
    }
    shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => { mainWindow = null; });
}

/* 下载：APK / EXE / ZIP 统一存到系统“下载”目录，完成后在文件管理器中定位 */
function setupDownloads() {
  session.defaultSession.on('will-download', (event, item) => {
    const name = item.getFilename() || ('git-app-store-' + Date.now());
    const target = path.join(app.getPath('downloads'), name);
    item.setSavePath(target);
    item.once('done', (e, state) => {
      if (state === 'completed' && mainWindow) {
        mainWindow.webContents.executeJavaScript(
          `window.__gasDownloaded && window.__gasDownloaded(${JSON.stringify(name)});`
        ).catch(() => {});
        if (/\.(apk|exe|msi|zip|dmg|deb|rpm)$/i.test(name)) shell.showItemInFolder(target);
      }
    });
  });
}

/* 窗口按钮：min / max / close */
ipcMain.handle('gas:win', (event, action) => {
  if (!mainWindow) return { ok: false };
  if (action === 'min') mainWindow.minimize();
  else if (action === 'max') {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  } else if (action === 'close') mainWindow.close();
  return { ok: true, maximized: mainWindow.isMaximized() };
});

ipcMain.handle('gas:maximized', () => (mainWindow ? mainWindow.isMaximized() : false));

ipcMain.handle('gas:download', async (event, payload) => {
  const url = payload && payload.url;
  if (!url) return { ok: false, error: 'missing url' };
  try {
    const name = (payload && payload.name) || path.basename(new URL(url).pathname) || 'download.bin';
    const target = path.join(app.getPath('downloads'), name);
    mainWindow.webContents.downloadURL(url);
    return { ok: true, path: target };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
});

ipcMain.handle('gas:open', async (event, url) => {
  try { await shell.openExternal(url); return { ok: true }; } catch (e) { return { ok: false }; }
});

ipcMain.handle('gas:info', () => ({
  version: app.getVersion(),
  platform: process.platform,
  server: SERVER_URL
}));

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  setupDownloads();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
