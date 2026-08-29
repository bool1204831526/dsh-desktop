'use strict'
/**
 * 关闭询问弹窗逻辑。
 *  - 两个行为按钮: 最小化到托盘 / 退出应用
 *  - ✕ 按钮与 Esc 键 = 取消 (closeChoice 'cancel'), 主窗口保持原样
 *  - 勾选"记住选择"后, 行为会写入设置
 */
const api = window.dshShell

// 根据当前设置决定默认高亮的按钮 (closeToTray=true 时默认最小化)
api.getSettings().then((s) => {
  const preferMinimize = s && s.closeToTray
  document.getElementById('minimize-btn').classList.toggle('btn-primary', !!preferMinimize)
  document.getElementById('minimize-btn').classList.toggle('btn-secondary', !preferMinimize)
  document.getElementById('quit-btn').classList.toggle('btn-primary', !preferMinimize)
  document.getElementById('quit-btn').classList.toggle('btn-secondary', !!preferMinimize)
  if (preferMinimize) document.getElementById('minimize-btn').focus()
  else document.getElementById('quit-btn').focus()
}).catch(() => {})

function remember() {
  return document.getElementById('remember-check').checked
}

document.getElementById('minimize-btn').addEventListener('click', () => {
  api.closeChoice({ action: 'minimize', remember: remember() })
})
document.getElementById('quit-btn').addEventListener('click', () => {
  api.closeChoice({ action: 'quit', remember: remember() })
})
// ✕ = 取消
document.getElementById('cancel-btn').addEventListener('click', () => {
  api.closeChoice({ action: 'cancel' })
})
// Esc = 取消
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') api.closeChoice({ action: 'cancel' })
})
