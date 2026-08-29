'use strict'
/**
 * preload: 渲染进程与主进程之间唯一的桥。
 * 只暴露最小、安全的能力; 渲染进程里拿不到 Node 能力 (contextIsolation + sandbox)。
 *
 * 以后想给加载页加功能(显示后端日志、设置项开关、重启后端按钮……),
 * 在这里加 IPC 通道, 再到 main.js 里实现对应的 handler。
 */
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('dshDesktop', {
  // 主进程推送的后端状态 (starting / started / reused / error / backend-exited)
  onBackendState: (cb) => {
    const listener = (_e, payload) => cb(payload)
    ipcRenderer.on('backend-state', listener)
    return () => ipcRenderer.removeListener('backend-state', listener)
  },
  onBackendExited: (cb) => {
    const listener = (_e, payload) => cb(payload)
    ipcRenderer.on('backend-exited', listener)
    return () => ipcRenderer.removeListener('backend-exited', listener)
  },
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
  },

  // ---- 桌面壳设置 (供 DSH 界面里的"界面设置"插件调用) ----
  // 与 src/shell-preload.js 使用同一组 IPC 通道
  getSettings: () => ipcRenderer.invoke('shell:get-settings'),
  updateSettings: (patch) => ipcRenderer.send('shell:update-settings', patch),
  pickIcon: () => ipcRenderer.invoke('shell:pick-icon'),
  applyIcon: (path) => ipcRenderer.send('shell:apply-icon', { path }),
  resetIcon: () => ipcRenderer.send('shell:reset-icon'),
  getIconPreview: () => ipcRenderer.invoke('shell:get-icon-preview'),

  // ---- DSH 界面背景 (界面设置) ----
  pickBackground: () => ipcRenderer.invoke('shell:pick-background'),
  applyBackground: (path) => ipcRenderer.send('shell:apply-background', { path }),
  resetBackground: () => ipcRenderer.send('shell:reset-background'),
  setBackgroundFrosted: (enabled) => ipcRenderer.send('shell:set-background-frosted', { enabled }),
  setDesktopWallpaper: () => ipcRenderer.invoke('shell:set-desktop-wallpaper'),

  // ---- 右上角窗口控制按钮 ----
  minimizeWindow: () => ipcRenderer.send('shell:win-minimize'),
  toggleMaximize: () => ipcRenderer.send('shell:win-maximize'),
  closeWindow: () => ipcRenderer.send('shell:win-close'),
})
