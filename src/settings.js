'use strict'
/**
 * 用户设置: 存一份 JSON 在 Electron 的 userData 目录。
 * 首次运行写入默认值; 之后读取本地文件。
 *
 * 想加配置项: 在 DEFAULTS 里加一个字段即可, 无需改其他代码。
 */
const { app } = require('electron')
const path = require('node:path')
const fs = require('node:fs')

const DEFAULTS = {
  // dsh 后端所在目录 (装有 @deepseek-ai/dsh 的项目根目录)
  backendDir: '',
  // 退出时是否停止"由本应用启动的"后端 (不会动你自己用 cmd 启动的实例)
  stopBackendOnQuit: true,
  // 点窗口关闭按钮: true=最小化到托盘继续后台跑, false=退出应用
  closeToTray: false,
  // 点关闭按钮时是否弹窗询问 (true=每次问; false=直接按 closeToTray 执行)
  askOnClose: true,
  // 自定义应用图标图片路径 (空 = 使用默认图标)
  iconPath: '',
  // DSH 界面背景图片路径 (即使隐藏也保留, 便于切回时恢复)
  backgroundPath: '',
  // 是否显示图片背景 (false = 隐藏但保留路径; 切回图片模式即恢复)
  backgroundEnabled: false,
  // 背景毛玻璃半透明模式 (true=面板半透明+图片模糊; false=图片作底、面板不透明)
  backgroundFrosted: true,
  // 背景图片显示方式: cover=铺满裁剪, contain=完整显示
  backgroundFit: 'cover',
  // 背景图片位置 (百分比 0-100, 50/50 = 居中; 拖动预览图调整)
  backgroundPosX: 50,
  backgroundPosY: 50,
  // 桌面壁纸毛玻璃模式: true=透明窗口 + 磨砂玻璃效果呈现桌面壁纸
  backgroundTransparent: false,
  // 磨砂强度 (0-100): 纱幔透明度百分比, 越高越"磨砂"/越暗, 文字越清晰
  wallpaperFrost: 34,
  // 等待后端就绪的最长时间 (ms)
  backendTimeoutMs: 90000,
}

function settingsPath() {
  return path.join(app.getPath('userData'), 'settings.json')
}

function loadSettings() {
  try {
    const raw = fs.readFileSync(settingsPath(), 'utf8')
    // 兼容带 UTF-8 BOM 的文件 (某些编辑器保存会带)
    return { ...DEFAULTS, ...JSON.parse(raw.replace(/^\uFEFF/, '')) }
  } catch {
    try {
      fs.mkdirSync(path.dirname(settingsPath()), { recursive: true })
      fs.writeFileSync(settingsPath(), JSON.stringify(DEFAULTS, null, 2), 'utf8')
    } catch { /* 只读环境下忽略 */ }
    return { ...DEFAULTS }
  }
}

function saveSettings(patch) {
  const next = { ...loadSettings(), ...patch }
  try {
    fs.mkdirSync(path.dirname(settingsPath()), { recursive: true })
    fs.writeFileSync(settingsPath(), JSON.stringify(next, null, 2), 'utf8')
  } catch { /* 忽略 */ }
  return next
}

module.exports = { DEFAULTS, loadSettings, saveSettings, settingsPath }
