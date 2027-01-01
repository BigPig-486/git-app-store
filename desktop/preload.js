'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopBridge', {
  version: '1.1.0',
  platform: 'windows',
  /** 无边框窗口的自定义按钮：min / max / close */
  win: (action) => ipcRenderer.invoke('gas:win', action),
  isMaximized: () => ipcRenderer.invoke('gas:maximized'),
  /** 交给 Electron 的下载器，走系统下载目录 */
  download: (url, name) => ipcRenderer.invoke('gas:download', { url, name }),
  /** 用系统默认浏览器打开 */
  open: (url) => ipcRenderer.invoke('gas:open', url),
  openExternal: (url) => ipcRenderer.invoke('gas:open', url),
  info: () => ipcRenderer.invoke('gas:info')
});
