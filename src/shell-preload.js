'use strict'
/**
 * 壳窗口(关闭询问弹窗)的安全桥。
 * 只暴露与本应用主进程通信的最小能力。
 * 设置相关能力已迁移到 DSH 界面内的「界面设置」页, 由主窗口 preload.js 提供。
 */
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('dshShell', {
  // 读当前设置 (invoke; 弹窗用它决定默认高亮按钮)
  getSettings: () => ipcRenderer.invoke('shell:get-settings'),
  // 关闭询问弹窗的抉择: { action: 'minimize'|'quit'|'cancel', remember: bool }
  closeChoice: (payload) => ipcRenderer.send('shell:close-choice', payload),
})
