'use strict'
/**
 * 加载页逻辑: 监听主进程推送的后端状态并展示。
 * 主进程在后端就绪后会自动把窗口切到 DSH GUI, 这里只是"等待期间的体验"。
 */
const statusEl = document.getElementById('status')
const detailEl = document.getElementById('detail')
const stageEl = document.querySelector('.stage')

const TEXT = {
  starting: '正在启动 DeepSeek Harness 后端(首次约需几秒)…',
  started: '后端已就绪, 正在打开界面…',
  reused: '检测到已有后端, 正在连接…',
  error: '启动失败',
  'backend-exited': '后端进程已退出',
}

function apply(payload) {
  const key = payload.state || 'starting'
  statusEl.textContent = TEXT[key] || key
  if (payload.message) detailEl.textContent = payload.message
  if (key === 'error') stageEl.classList.add('error')
  if (key === 'started' || key === 'reused') stageEl.classList.add('done')
}

window.dshDesktop?.onBackendState(apply)
window.dshDesktop?.onBackendExited((p) => {
  stageEl.classList.add('error')
  statusEl.textContent = '后端进程意外退出'
  detailEl.textContent = `code=${p.code ?? '?'} signal=${p.signal ?? '?'} — 请查看 userData/dsh-backend.log`
})
