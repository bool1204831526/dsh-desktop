// dsh-desktop-interface 宿主侧: 额度余额数据源 + 背景/壁纸图片服务。
// 读取 DeepSeek API Key, 调用官方余额接口, 通过 /api/dsh-desktop/quota 提供给浏览器端;
// 通过 /api/dsh-desktop/background 提供背景图, /api/dsh-desktop/wallpaper 提供 Windows 桌面壁纸。
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const name = 'dsh-desktop-interface'
export const inject = ['webServer']

/** 余额结果缓存时长 (ms): 客户端每 60s 轮询一次, 大多数命中缓存, 实际约每分钟一次真实请求。 */
const CACHE_MS = 60_000

function dshHome() {
  return process.env.DSH_HOME || join(homedir(), '.dsh')
}

/**
 * 解析"正在显示"的 Windows 桌面壁纸文件路径, 按可靠性/新鲜度:
 * 1. 主题渲染缓存 %APPDATA%\Microsoft\Windows\Themes\CachedFiles\CachedImage_* (取最新)
 *    —— Windows 实际渲染的壁纸缓存, 换壁纸即时更新, 最接近桌面所见
 * 2. %APPDATA%\Microsoft\Windows\Themes\TranscodedWallpaper
 *    —— 解码壁纸副本, 但可能滞后于最近的更换
 * 3. 注册表 HKCU\Control Panel\Desktop → WallPaper (仅当它指向一个真实文件;
 *    —— 第三方输入法等可能把该值指向自己的壁纸目录)
 */
function wallpaperPath() {
  const themesDir = join(
    process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'),
    'Microsoft', 'Windows', 'Themes',
  )
  // 1) CachedFiles 里最新的 CachedImage
  try {
    const cachedDir = join(themesDir, 'CachedFiles')
    const files = readdirSync(cachedDir)
      .filter((f) => /^CachedImage_.+\.(jpe?g|png|bmp|webp)$/i.test(f))
      .map((f) => join(cachedDir, f))
    let best = null
    for (const f of files) {
      try {
        const st = statSync(f)
        if (best === null || st.mtimeMs > best.mtimeMs) best = { p: f, mtimeMs: st.mtimeMs }
      } catch { /* 跳过 */ }
    }
    if (best) return best.p
  } catch { /* 目录不存在或不可读 */ }
  // 2) TranscodedWallpaper
  const tw = join(themesDir, 'TranscodedWallpaper')
  if (existsSync(tw)) return tw
  // 3) 注册表 (仅当指向真实文件, 排除目录/失效路径)
  try {
    const out = execFileSync('reg', ['query', 'HKCU\\Control Panel\\Desktop', '/v', 'WallPaper'], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 5000,
    })
    const m = out.match(/WallPaper\s+REG_SZ\s+(.+)/i)
    const p = m && m[1].trim()
    if (p && existsSync(p) && statSync(p).isFile()) return p
  } catch { /* 注册表读取失败 */ }
  return ''
}

/** 按文件内容魔数嗅探图片类型 (壁纸等无扩展名文件也可靠) */
function sniffImageType(buf) {
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png'
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg'
  if (buf.length >= 6 && buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return 'image/gif'
  if (buf.length >= 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'image/webp'
  return 'application/octet-stream'
}

/** 读本地图片文件并响应 (类型用内容魔数嗅探, 兼容无扩展名的壁纸文件) */
function serveImageFile(res, p) {
  try {
    const buf = readFileSync(p)
    res.writeHead(200, { 'content-type': sniffImageType(buf), 'cache-control': 'no-store' })
    res.end(buf)
  } catch {
    res.writeHead(500)
    res.end('error')
  }
}

/**
 * 读取 DeepSeek API Key, 按可信度依次尝试:
 *  1. 凭据服务 (ctx.credentials, 若 web profile 挂载了凭据能力)
 *  2. 进程环境变量 (DEEPSEEK_API_KEY / DEEPSEEK_KEY)
 *  3. 直接解析 $DSH_HOME/.credentials.yaml (version 1: refs.DEEPSEEK_API_KEY)
 */
async function apiKey(ctx) {
  const creds = ctx && ctx.get('credentials')
  if (creds) {
    try {
      const r = await creds.resolve('DEEPSEEK_API_KEY')
      if (r && typeof r.value === 'string' && r.value) return r.value
    } catch { /* 尝试下一层 */ }
  }
  const envKey = process.env.DEEPSEEK_API_KEY || process.env.DEEPSEEK_KEY || ''
  if (envKey) return envKey
  try {
    const text = await readFile(join(dshHome(), '.credentials.yaml'), 'utf8')
    try {
      const { parse } = await import('yaml')
      const doc = parse(text)
      const v = doc && doc.refs && doc.refs.DEEPSEEK_API_KEY
      if (typeof v === 'string' && v) return v
    } catch {
      const m = text.match(/^\s*DEEPSEEK_API_KEY\s*:\s*["']?([^\s"']+)/m)
      if (m && m[1]) return m[1]
    }
  } catch { /* 文件不存在或不可读 */ }
  return ''
}

function apiBase() {
  return (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/+$/, '')
}

export function apply(ctx) {
  const webServer = ctx.get('webServer')
  if (webServer === undefined) return

  let cache = { at: 0, body: null }

  async function fetchBalance() {
    const key = await apiKey(ctx)
    if (!key) return { available: false, reason: 'no-api-key' }
    try {
      const ctrl = new AbortController()
      const t = setTimeout(() => ctrl.abort(), 8000)
      const res = await fetch(`${apiBase()}/user/balance`, {
        headers: { Authorization: `Bearer ${key}` },
        signal: ctrl.signal,
      })
      clearTimeout(t)
      if (!res.ok) return { available: false, reason: `http-${res.status}` }
      const json = await res.json()
      const info = json && Array.isArray(json.balance_infos) && json.balance_infos[0]
      if (!info) return { available: false, reason: 'bad-response' }
      return {
        available: true,
        currency: info.currency || 'CNY',
        total: Number(info.total_balance) || 0,
        granted: Number(info.granted_balance) || 0,
        toppedUp: Number(info.topped_up_balance) || 0,
        fetchedAt: Date.now(),
      }
    } catch {
      return { available: false, reason: 'fetch-failed' }
    }
  }

  // 注册余额查询路由 (webServer.register 返回 disposer, 交给 ctx.effect 管理生命周期)
  ctx.effect(() => webServer.register({
    kind: 'exact',
    path: '/api/dsh-desktop/quota',
    async handler(_req, res) {
      try {
        if (Date.now() - cache.at > CACHE_MS) {
          cache = { at: Date.now(), body: await fetchBalance() }
        }
        res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
        res.end(JSON.stringify(cache.body))
      } catch {
        res.writeHead(500)
        res.end('{"available":false,"reason":"internal"}')
      }
    },
  }))

  // 注册背景图片路由: 读 Electron 端 settings.json 里配置的 backgroundPath, 把图片喂给浏览器端
  ctx.effect(() => webServer.register({
    kind: 'exact',
    path: '/api/dsh-desktop/background',
    handler(_req, res) {
      let p = ''
      try {
        const settingsFile = join(process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'), 'dsh-desktop', 'settings.json')
        const s = JSON.parse(readFileSync(settingsFile, 'utf8'))
        p = s && typeof s.backgroundPath === 'string' && s.backgroundPath ? s.backgroundPath : ''
      } catch { /* 读不到配置则按未设置处理 */ }
      if (!p || !existsSync(p)) {
        res.writeHead(404)
        res.end('not found')
        return
      }
      serveImageFile(res, p)
    },
  }))

  // 注册桌面壁纸路由: 「壁纸毛玻璃」模式的数据源。
  // 优先服务 Electron 主进程实时截取的桌面层帧 (live-wallpaper.jpg), 动态壁纸也能呈现;
  // 无实时帧时回退到静态壁纸来源。
  ctx.effect(() => webServer.register({
    kind: 'exact',
    path: '/api/dsh-desktop/wallpaper',
    handler(_req, res) {
      const liveFile = join(
        process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'),
        'dsh-desktop', 'live-wallpaper.jpg',
      )
      if (existsSync(liveFile)) {
        serveImageFile(res, liveFile)
        return
      }
      const p = wallpaperPath()
      if (!p) {
        res.writeHead(404)
        res.end('not found')
        return
      }
      serveImageFile(res, p)
    },
  }))
}
