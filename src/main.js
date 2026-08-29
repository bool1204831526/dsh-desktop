'use strict'
/**
 * dsh-desktop 主进程
 *
 * 职责:
 *  1. 探测 127.0.0.1:3080 上是否已有 dsh 后端在跑 —— 有则直接接管(复用),
 *     没有则用你本地的 dsh CLI 静默启动一个(自动启动, 告别 cmd 窗口)。
 *  2. 打开一个原生窗口加载 DSH Web GUI。
 *  3. 托盘图标 + 生命周期管理: 退出时可选地停掉"由本应用启动的"后端进程树。
 *
 * 想自己改功能? 入口都在这里:
 *  - 托盘菜单   -> createTray()
 *  - 窗口行为   -> createWindow()
 *  - 后端管理   -> spawnBackend() / waitForBackend() / killBackendTree()
 *  - 用户设置   -> src/settings.js
 *  - 界面(加载页) -> src/renderer/  (想改"桌面壳"的样式就改这里)
 *  - DSH 本身的界面 -> 用 DSH 客户端插件系统(主题 / Slot), 与桌面壳无关
 */

const { app, BrowserWindow, Tray, Menu, nativeImage, shell, dialog, ipcMain } = require('electron')
const { spawn } = require('node:child_process')
const crypto = require('node:crypto')
const net = require('node:net')
const path = require('node:path')
const os = require('node:os')
const fs = require('node:fs')
const { loadSettings, saveSettings } = require('./settings')

// 从环境变量读取, 便于测试/自定义; 默认与 dsh 官方端口一致
const DSH_URL = process.env.DSH_WEB_URL || 'http://127.0.0.1:3080'
const DSH_PORT = Number(new URL(DSH_URL).port) || 3080
const PROJECT_DIR = path.join(__dirname, '..')
const RENDERER_DIR = path.join(__dirname, 'renderer')
const SHELL_PRELOAD = path.join(__dirname, 'shell-preload.js')

// 窗口标题栏(左上角图标旁)的固定文字
const APP_TITLE = 'my harness'

// 默认图标 (assets/icon.png; 窗口/托盘都会用它)
const DEFAULT_ICON_PNG = path.join(PROJECT_DIR, 'assets', 'icon.png')

// ---------------------------------------------------------------------------
// 应用图标: 支持用户自定义图片, 各场景自动适配尺寸
// ---------------------------------------------------------------------------

/** 当前应使用的图标图片路径 (自定义的失效则回退默认) */
function resolveIconPath() {
  const p = settings && settings.iconPath
  if (p && fs.existsSync(p)) return p
  return DEFAULT_ICON_PNG
}

/** 等比缩放: 长边不超过 maxSize, 保持宽高比 (nativeImage.resize 默认会拉伸) */
function fitImage(img, maxSize) {
  const s = img.getSize()
  if (!s.width || !s.height) return img
  const scale = Math.min(1, maxSize / Math.max(s.width, s.height))
  const w = Math.max(1, Math.round(s.width * scale))
  const h = Math.max(1, Math.round(s.height * scale))
  return img.resize({ width: w, height: h })
}

/** 生成各场景尺寸的图标 (托盘 16px / 窗口 256px, 均保持比例) */
function buildIconImages(src) {
  let img = nativeImage.createFromPath(src)
  if (img.isEmpty()) img = nativeImage.createFromPath(DEFAULT_ICON_PNG)
  return {
    tray: fitImage(img, 16),
    window: fitImage(img, 256),
  }
}

/** 即时应用当前图标到窗口(标题栏+任务栏)与托盘 */
function applyAppIcon() {
  const src = resolveIconPath()
  const { tray: trayImg, window: winImg } = buildIconImages(src)
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.setIcon(winImg)
  if (tray) tray.setImage(trayImg)
  syncShortcutIcon(src) // 尽力同步桌面快捷方式图标, 失败不影响主流程
}

/**
 * 把 PNG 打包成 Windows 可用的 .ico (PNG-in-ICO, 256x256 条目)
 * 这样无需外部工具, 就能给快捷方式提供图标文件
 */
function makeIconIco(pngBuffer, destPath) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0) // reserved
  header.writeUInt16LE(1, 2) // type: icon
  header.writeUInt16LE(1, 4) // count
  const entry = Buffer.alloc(16)
  entry.writeUInt8(0, 0) // width 0 = 256
  entry.writeUInt8(0, 1) // height 0 = 256
  entry.writeUInt8(0, 2) // color count
  entry.writeUInt8(0, 3) // reserved
  entry.writeUInt16LE(1, 4) // planes
  entry.writeUInt16LE(32, 6) // bit count
  entry.writeUInt32LE(pngBuffer.length, 8) // bytes in res
  entry.writeUInt32LE(22, 12) // image offset
  fs.writeFileSync(destPath, Buffer.concat([header, entry, pngBuffer]))
}

/** 尽力更新桌面快捷方式的图标 (PowerShell + WScript COM 重写 .lnk) */
function syncShortcutIcon(src) {
  try {
    const img = nativeImage.createFromPath(src)
    if (img.isEmpty()) return

    // 关键: 每次更换写入"新文件名"的 .ico (按图片内容哈希命名)。
    // Windows 资源管理器按图标文件路径缓存, 路径不变时旧图标不会刷新。
    const hash = crypto.createHash('sha1').update(img.toPNG()).digest('hex').slice(0, 12)
    const userData = app.getPath('userData')
    const icoPath = path.join(userData, `app-icon-${hash}.ico`)
    makeIconIco(fitImage(img, 256).toPNG(), icoPath)

    // 清理旧图标文件, 只留最新
    try {
      const old = fs.readdirSync(userData).filter((f) => /^app-icon-[0-9a-f]{12}\.ico$/.test(f))
      for (const f of old) {
        if (path.join(userData, f) !== icoPath) fs.unlinkSync(path.join(userData, f))
      }
    } catch { /* 忽略 */ }

    const desktop = app.getPath('desktop')
    const lnkCandidates = [
      path.join(desktop, `${APP_TITLE}.lnk`),
      path.join(desktop, 'DeepSeek Harness.lnk'),
    ]
    const lnkPath = lnkCandidates.find((p) => fs.existsSync(p))
    if (!lnkPath) return

    const esc = (s) => String(s).replace(/'/g, "''")
    const script =
      `$ws = New-Object -ComObject WScript.Shell; ` +
      `$lnk = $ws.CreateShortcut('${esc(lnkPath)}'); ` +
      `$lnk.IconLocation = '${esc(icoPath)}'; $lnk.Save()`
    const child = spawn('powershell', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', script], {
      windowsHide: true,
      stdio: 'ignore',
    })
    child.on('error', () => {})
  } catch { /* 忽略: 快捷方式同步失败不影响主流程 */ }
}

// 可选: 用环境变量覆盖配置目录 (测试/多实例用; Windows 下 Chromium 不认 APPDATA 环境变量)
if (process.env.DSH_DESKTOP_USERDATA) {
  try { app.setPath('userData', process.env.DSH_DESKTOP_USERDATA) } catch { /* 忽略 */ }
}

const IS_DEV = process.argv.includes('--dev')

let mainWindow = null
let tray = null
let backendProc = null // 仅当"由本应用启动"时非空
let weOwnBackend = false
let quitting = false
let settings = null
let pendingState = null // 加载页监听器就绪前暂存的后端状态
let closeDialogWin = null // 关闭询问弹窗

// ---------------------------------------------------------------------------
// 工具: 探测端口 / 找 node / 找 dsh CLI / 杀进程树
// ---------------------------------------------------------------------------

function isPortOpen(port, host = '127.0.0.1', timeout = 1500) {
  return new Promise((resolve) => {
    const sock = net.connect({ port, host })
    sock.setTimeout(timeout)
    sock.once('connect', () => { sock.destroy(); resolve(true) })
    sock.once('timeout', () => { sock.destroy(); resolve(false) })
    sock.once('error', () => resolve(false))
  })
}

/** 找系统 node.exe —— 后端必须用真正的 Node 跑, 不能用 Electron 自带的 */
function findNode() {
  const candidates = [
    process.env.DSH_DESKTOP_NODE,
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'nodejs', 'node.exe'),
    path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'nodejs', 'node.exe'),
    'node', // 最后兜底: 依赖 PATH
  ]
  for (const c of candidates) {
    if (!c) continue
    if (c === 'node') return c
    try { fs.accessSync(c); return c } catch { /* 下一个 */ }
  }
  return 'node'
}

/** 定位本地 dsh CLI 入口 (node_modules/@deepseek-ai/dsh/lib/bin.js) */
function findDshEntry(backendDir) {
  const candidates = [
    path.join(backendDir, 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'bin.js'),
    path.join(backendDir, 'node_modules', '.pnpm', 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'bin.js'),
  ]
  for (const c of candidates) {
    try { fs.accessSync(c); return c } catch { /* 下一个 */ }
  }
  return null
}

/** 默认后端目录: 设置 > 环境变量 > ~/dsh-app > 项目内 ./dsh-app */
function resolveBackendDir() {
  if (settings.backendDir && fs.existsSync(settings.backendDir)) return settings.backendDir
  if (process.env.DSH_DESKTOP_BACKEND_DIR) return process.env.DSH_DESKTOP_BACKEND_DIR
  const home = os.homedir()
  for (const p of [path.join(home, 'dsh-app'), path.join(PROJECT_DIR, 'dsh-app')]) {
    if (fs.existsSync(path.join(p, 'node_modules', '@deepseek-ai', 'dsh'))) return p
  }
  return path.join(home, 'dsh-app')
}

/** 杀掉一个进程的整棵进程树 (Windows: taskkill /T /F) */
function killBackendTree() {
  if (!backendProc || backendProc.pid == null) return
  const pid = backendProc.pid
  backendProc = null
  weOwnBackend = false
  try {
    const killer = spawn('taskkill', ['/pid', String(pid), '/T', '/F'], {
      windowsHide: true,
      stdio: 'ignore',
    })
    killer.on('error', () => {})
  } catch { /* 忽略 */ }
}

// ---------------------------------------------------------------------------
// 后端管理
// ---------------------------------------------------------------------------

function spawnBackend(backendDir, dshEntry) {
  const nodeBin = findNode()
  const logFile = path.join(app.getPath('userData'), 'dsh-backend.log')
  // 同步打开日志 fd, 再包装成流 —— spawn 要求 stdio 里的流 fd 已就绪
  const logFd = fs.openSync(logFile, 'a')
  const logStream = fs.createWriteStream(null, { fd: logFd })

  // 自定义端口: DSH_WEB_URL 指向非 3080 时, 自动把端口传给 dsh web
  const args = [dshEntry, 'web', '--no-open'] // --no-open: 别让 dsh 再开一个浏览器, 应用自己的窗口就是"浏览器"
  if (DSH_PORT !== 3080) args.push('--port', String(DSH_PORT))

  logStream.write(`\n[${new Date().toISOString()}] 启动 dsh 后端: ${nodeBin} ${args.join(' ')} (cwd=${backendDir})\n`)

  backendProc = spawn(nodeBin, args, {
    cwd: backendDir,
    windowsHide: true, // 不弹黑窗口 —— 这正是"告别 cmd"的关键
    env: { ...process.env },
    stdio: ['ignore', logStream, logStream],
  })
  weOwnBackend = true

  backendProc.on('error', (err) => {
    logStream.write(`[${new Date().toISOString()}] 后端进程错误: ${err.message}\n`)
  })
  backendProc.on('exit', (code, signal) => {
    logStream.write(`[${new Date().toISOString()}] 后端进程退出 code=${code} signal=${signal}\n`)
    logStream.end()
    // 若非主动退出且后端是我们在管, 通知加载页(可在这里扩展"自动重启"逻辑)
    if (quitting || !weOwnBackend) return
    backendProc = null
    weOwnBackend = false
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('backend-exited', { code, signal })
    }
  })
  return backendProc
}

/** 等待后端就绪, 超时返回 false */
async function waitForBackend(timeoutMs) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (await isPortOpen(DSH_PORT)) return true
    await new Promise((r) => setTimeout(r, 500))
  }
  return isPortOpen(DSH_PORT)
}

// ---------------------------------------------------------------------------
// 窗口 / 托盘
// ---------------------------------------------------------------------------

/** 向后端状态推送, 加载页未就绪时先暂存, 等 did-finish-load 再补发 */
function sendBackendState(payload) {
  if (!mainWindow || mainWindow.isDestroyed()) return
  if (mainWindow.webContents.getURL().startsWith('file:')) {
    pendingState = payload
  } else {
    mainWindow.webContents.send('backend-state', payload)
  }
}

function createWindow() {
  // 始终透明 + 无边框: 模式切换(关闭/图片/壁纸毛玻璃)纯客户端完成, 无需重启。
  // 透明窗口在 Windows 上无原生边框, 由客户端注入顶部拖动条移动窗口。
  // backgroundMaterial 'acrylic' 尝试 DWM 原生模糊, 不支持时由页面 CSS 模拟磨砂。
  // 透明窗口禁用最大化 (Windows 上透明+最大化有已知渲染问题)。
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    show: false,
    title: APP_TITLE,
    autoHideMenuBar: true,
    transparent: true,
    frame: false,
    maximizable: true, // 最大化/还原切换按钮需要
    backgroundColor: '#00000000',
    backgroundMaterial: 'acrylic',
    icon: buildIconImages(resolveIconPath()).window,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })
  // 创建后再设一次 Acrylic (失败静默, 不影响使用)
  try { mainWindow.setBackgroundMaterial('acrylic') } catch { /* 不支持则忽略 */ }

  // 固定标题栏文字: 禁止网页/会话标题覆盖左上角的 "my harness"
  mainWindow.on('page-title-updated', (e) => e.preventDefault())

  // 先显示本地加载页(带"正在启动后端"状态), 后端就绪后再切到真实 GUI
  mainWindow.loadFile(path.join(RENDERER_DIR, 'index.html'))
  mainWindow.once('ready-to-show', () => mainWindow.show())

  mainWindow.webContents.on('did-finish-load', () => {
    // 加载页挂好监听后, 补发之前暂存的状态
    if (pendingState) {
      mainWindow.webContents.send('backend-state', pendingState)
      pendingState = null
    }
  })

  mainWindow.on('close', (e) => {
    if (quitting) return // 程序主动退出(托盘菜单/应用退出), 直接放行

    // 设置里选了"直接执行"(不询问): 按 closeToTray 决定
    if (settings.askOnClose === false) {
      if (settings.closeToTray) {
        e.preventDefault()
        mainWindow.hide()
      }
      return
    }

    // 默认: 每次点 X 都弹自定义询问窗 (弹窗的 ✕/Esc = 取消, 窗口保持原样)
    e.preventDefault()
    showCloseDialog()
  })
  mainWindow.on('closed', () => { mainWindow = null })

  mainWindow.webContents.on('did-finish-load', () => {
    const url = mainWindow.webContents.getURL()
    if (!url.startsWith('file:')) {
      mainWindow.setTitle(APP_TITLE) // 保险起见, 加载完再钉一次
    }
  })

  return mainWindow
}

function createTray() {
  let image = buildIconImages(resolveIconPath()).tray
  if (image.isEmpty()) {
    image = nativeImage.createEmpty()
    // 图标缺失时托盘仍保留文字菜单 (Windows 托盘无图标时不可见, 这里只保证不崩溃)
  }
  tray = new Tray(image)
  tray.setToolTip(APP_TITLE)

  const menu = Menu.buildFromTemplate([
    { label: '显示主窗口', click: () => { mainWindow?.show(); mainWindow?.focus() } },
    { label: '在浏览器中打开', click: () => { shell.openExternal(DSH_URL) } },
    { type: 'separator' },
    {
      label: '退出并停止服务',
      click: () => {
        quitting = true
        app.quit()
      },
    },
  ])
  tray.setContextMenu(menu)
  tray.on('double-click', () => { mainWindow?.show(); mainWindow?.focus() })
}

// ---------------------------------------------------------------------------
// 壳窗口: 关闭询问弹窗 (与加载页同一套深色主题)
// 设置入口已迁移到 DSH 界面内的「界面设置」页, 不再使用独立设置窗口。
// ---------------------------------------------------------------------------

function shellWindowOptions(width, height) {
  return {
    width,
    height,
    show: false,
    frame: false, // 无系统边框, 用自定义标题栏
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    backgroundColor: '#1a1d27',
    webPreferences: {
      preload: SHELL_PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  }
}

/** 关闭询问弹窗 (模态于主窗口; ✕/Esc = 取消) */
function showCloseDialog() {
  if (!mainWindow || mainWindow.isDestroyed()) return
  if (closeDialogWin && !closeDialogWin.isDestroyed()) { closeDialogWin.focus(); return }

  closeDialogWin = new BrowserWindow({
    ...shellWindowOptions(400, 300),
    parent: mainWindow,
    modal: true,
  })
  closeDialogWin.loadFile(path.join(RENDERER_DIR, 'close-dialog.html'))
  closeDialogWin.once('ready-to-show', () => closeDialogWin.show())
  closeDialogWin.on('closed', () => { closeDialogWin = null })
}

// ---------------------------------------------------------------------------
// 壳窗口 IPC
// ---------------------------------------------------------------------------

function registerShellIpc() {
  // 供 DSH 界面内「界面设置」页 (window.dshDesktop) 与关闭询问弹窗使用
  ipcMain.handle('shell:get-settings', () => settings)

  // 保存设置变更 (界面设置页, 立即生效)
  ipcMain.on('shell:update-settings', (_e, patch) => {
    if (patch && typeof patch === 'object') {
      settings = saveSettings(patch)
    }
  })

  // 右上角窗口控制按钮
  ipcMain.on('shell:win-minimize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.minimize()
  })
  ipcMain.on('shell:win-maximize', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return
    // 最大化/还原切换
    if (mainWindow.isMaximized()) mainWindow.unmaximize()
    else mainWindow.maximize()
  })
  ipcMain.on('shell:win-close', () => {
    // 走正常 close 流程 (会弹出关闭询问弹窗)
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.close()
  })

  // 关闭询问弹窗的抉择
  ipcMain.on('shell:close-choice', (_e, payload) => {
    if (!payload || !payload.action) return
    const { action, remember } = payload

    if (action === 'cancel') {
      // 取消: 什么都不做, 窗口保持原样
      closeDialogWin?.close()
      return
    }

    // 勾选"记住选择": 写入设置, 以后点 X 直接执行
    if (remember) {
      settings = saveSettings({ askOnClose: false, closeToTray: action === 'minimize' })
    }

    closeDialogWin?.close()
    if (action === 'minimize') {
      mainWindow?.hide()
    } else if (action === 'quit') {
      quitting = true
      app.quit() // before-quit 里会清理自己启动的后端
    }
  })

  // ------------------------------------------------------------------
  // 应用图标 (界面设置)
  // ------------------------------------------------------------------

  // 选择图标图片: 弹出系统文件选择框
  ipcMain.handle('shell:pick-icon', async () => {
    const opts = {
      title: '选择应用图标图片',
      properties: ['openFile'],
      filters: [
        { name: '图片', extensions: ['png', 'jpg', 'jpeg', 'ico', 'webp', 'gif', 'bmp'] },
        { name: '所有文件', extensions: ['*'] },
      ],
    }
    const win = mainWindow && !mainWindow.isDestroyed() ? mainWindow : null
    const r = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts)
    if (r.canceled || !r.filePaths || !r.filePaths[0]) return { canceled: true }
    return { canceled: false, path: r.filePaths[0] }
  })

  // 应用自定义图标 (即时生效 + 保存)
  ipcMain.on('shell:apply-icon', (_e, payload) => {
    const p = payload && payload.path
    if (p && fs.existsSync(p)) {
      settings = saveSettings({ iconPath: p })
      applyAppIcon()
    }
  })

  // 恢复默认图标
  ipcMain.on('shell:reset-icon', () => {
    settings = saveSettings({ iconPath: '' })
    applyAppIcon()
  })

  // 界面设置页里的图标预览 (data URL + 文件名)
  ipcMain.handle('shell:get-icon-preview', () => {
    const src = resolveIconPath()
    const img = nativeImage.createFromPath(src)
    if (img.isEmpty()) return { dataUrl: null, name: '默认图标' }
    return {
      dataUrl: fitImage(img, 48).toDataURL(),
      name: src === DEFAULT_ICON_PNG ? '默认图标' : path.basename(src),
    }
  })

  // ------------------------------------------------------------------
  // DSH 界面背景 (界面设置)
  // ------------------------------------------------------------------

  // 选择背景图片: 弹出系统文件选择框
  ipcMain.handle('shell:pick-background', async () => {
    const opts = {
      title: '选择背景图片',
      properties: ['openFile'],
      filters: [
        { name: '图片', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] },
        { name: '所有文件', extensions: ['*'] },
      ],
    }
    const win = mainWindow && !mainWindow.isDestroyed() ? mainWindow : null
    const r = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts)
    if (r.canceled || !r.filePaths || !r.filePaths[0]) return { canceled: true }
    return { canceled: false, path: r.filePaths[0] }
  })

  // 应用背景图片 (即时生效 + 保存)
  ipcMain.on('shell:apply-background', (_e, payload) => {
    const p = payload && payload.path
    if (p && fs.existsSync(p)) {
      settings = saveSettings({ backgroundPath: p })
    }
  })

  // 恢复默认背景
  ipcMain.on('shell:reset-background', () => {
    settings = saveSettings({ backgroundPath: '' })
  })

  // 毛玻璃模式开关
  ipcMain.on('shell:set-background-frosted', (_e, payload) => {
    settings = saveSettings({ backgroundFrosted: !!(payload && payload.enabled) })
  })

  // 设为桌面壁纸: 把当前选中的背景图片通过系统 API 设为 Windows 桌面壁纸。
  // 可修复被输入法等写入失效路径而卡住的壁纸 (SPI_SETDESKWALLPAPER 会重写注册表并刷新桌面)。
  ipcMain.handle('shell:set-desktop-wallpaper', async () => {
    const p = settings && settings.backgroundPath
    if (!p || !fs.existsSync(p)) return { ok: false, reason: 'no-background' }
    try {
      const csPath = path.join(app.getPath('temp'), 'dsh-set-wallpaper.cs')
      fs.writeFileSync(csPath, [
        'using System;',
        'using System.Runtime.InteropServices;',
        'public class DshWallpaper {',
        '  [DllImport("user32.dll", CharSet=CharSet.Unicode, SetLastError=true)]',
        '  public static extern int SystemParametersInfo(uint uAction, uint uParam, string lpvParam, uint fuWinIni);',
        '}',
      ].join('\n'), 'utf8')
      const script =
        `Add-Type -Path '${csPath.replace(/'/g, "''")}'; ` +
        `[DshWallpaper]::SystemParametersInfo(0x14, 0, '${p.replace(/'/g, "''")}', 3)`
      const ok = await new Promise((resolve) => {
        const child = spawn('powershell', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', script], {
          windowsHide: true,
        })
        child.on('error', () => resolve(false))
        child.on('close', (code) => resolve(code === 0))
      })
      return { ok }
    } catch {
      return { ok: false }
    }
  })
}

// ---------------------------------------------------------------------------
// 启动流程
// ---------------------------------------------------------------------------

async function boot() {
  createWindow()

  const backendDir = resolveBackendDir()
  const dshEntry = findDshEntry(backendDir)

  // 1) 已有后端在跑? 直接接管
  if (await isPortOpen(DSH_PORT)) {
    sendBackendState({ state: 'reused', port: DSH_PORT })
    mainWindow.loadURL(DSH_URL)
    return
  }

  // 2) 没有 -> 自动启动
  if (!dshEntry) {
    sendBackendState({
      state: 'error',
      message: `未找到 dsh CLI (${backendDir} 下没有 node_modules/@deepseek-ai/dsh)。请安装 dsh 或在设置中指定 backendDir。`,
    })
    return
  }

  sendBackendState({ state: 'starting', port: DSH_PORT })
  spawnBackend(backendDir, dshEntry)

  const ok = await waitForBackend(settings.backendTimeoutMs)
  if (ok) {
    sendBackendState({ state: 'started', port: DSH_PORT })
    mainWindow.loadURL(DSH_URL)
  } else {
    sendBackendState({
      state: 'error',
      message: `后端在 ${settings.backendTimeoutMs / 1000}s 内没有就绪, 请查看日志: ${path.join(app.getPath('userData'), 'dsh-backend.log')}`,
    })
  }
}

// ---------------------------------------------------------------------------
// 应用生命周期
// ---------------------------------------------------------------------------

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.show()
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    registerShellIpc()
    settings = loadSettings() // 先加载设置: 图标/关闭行为等在创建窗口前就绪
    try { createTray() } catch (err) { console.error('tray failed:', err) }
    boot()
    applyAppIcon() // 确保窗口/托盘/快捷方式图标按当前设置生效
    // 开发模式 (npm run dev): 启动 2 秒后自动弹出关闭询问窗, 方便调试样式
    if (IS_DEV) {
      setTimeout(() => { if (mainWindow && !mainWindow.isDestroyed()) showCloseDialog() }, 2000)
    }
  })

  app.on('window-all-closed', () => {
    // 关闭窗口即退出(与"关 cmd 窗口"语义一致, 但会顺带清理自己启动的后端)
    app.quit()
  })

  app.on('before-quit', () => {
    quitting = true
    if (weOwnBackend && settings.stopBackendOnQuit) {
      killBackendTree()
    }
  })
}
