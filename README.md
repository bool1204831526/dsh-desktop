# dsh-desktop — DeepSeek Harness 桌面客户端

一个 **Electron** 桌面壳,把 DeepSeek Harness 的 Web GUI 装进原生窗口,并且**自动帮你把后端跑起来**——从此不用再手动开 cmd 窗口。

> 本项目完全自建、代码透明,方便你以后自己扩展。

## 它能做什么

- 双击启动 → 自动检测 `http://127.0.0.1:3080`:
  - 已有后端在跑(比如你自己用 cmd 启动的)→ **直接接管**,不做任何多余操作;
  - 没有后端 → **静默启动**你本地的 `dsh web`(无黑窗口),就绪后自动打开界面。
- 原生窗口加载 DSH GUI,自带一个可自定义的**加载页**。
- 点击关闭按钮 (✕) 弹出**自定义询问窗**(与加载页同款深色主题):最小化到托盘 / 退出应用 / 取消;弹窗的 ✕ 和 Esc 均为**取消**,窗口保持原样。
- **设置入口**:DSH 左下角「设置」面板里的**「界面设置」页**(web profile 挂载的 `dsh-desktop-interface` 插件):应用图标(随时换图, 自动适配窗口/任务栏/托盘/快捷方式尺寸)、**界面背景**(选图铺满 + 毛玻璃半透明开关)与关闭行为三选一。仅在桌面端窗口中可用(通过 `window.dshDesktop` 桥与主进程通信);直接用浏览器打开时该页会提示不可用。
- **界面背景**:在「界面设置」里选一张图片作为 DSH 界面背景(经 `/api/dsh-desktop/background` 由宿主侧提供):显示方式(铺满裁剪/完整显示)、**预览图直接拖动选择显示区域**(实时同步)、毛玻璃开关;另有**桌面壁纸毛玻璃**模式——窗口透明, 直接看到桌面壁纸(含 Wallpaper Engine 等动态壁纸, 实时、不闪烁), 磨砂强度可调; **切换即时生效, 无需重启**; 切回图片背景时**自动沿用上次的图片**。窗口**始终透明无边框**(Windows 透明窗口无原生边框), 顶部有可拖动条便于移动; 透明窗口禁用最大化。另有**设为桌面壁纸**按钮, 可修复被输入法等写入失效路径而卡住的壁纸。
- **左栏额度条**:DSH 左侧栏底部(设置按钮旁)有一根**纵向余额条**——宿主侧读 `DEEPSEEK_API_KEY` 调 DeepSeek 官方余额接口(60s 缓存),按"历史最高余额"比例显示剩余额度,绿色=充足 / 黄色=偏低 / 红色=告急;悬停显示剩余/已消耗/充值明细,点击立即刷新。未配置 Key 时显示灰色占位。
- 系统托盘:显示窗口 / 浏览器打开 / 退出并停止服务。
- 退出时**只清理"由本应用启动的"后端**,绝不动你自己用 cmd 启动的实例。
- 单实例锁:重复双击只会聚焦已有窗口。
- 开发模式 `npm run dev`:启动后自动弹出关闭询问窗,方便调试样式。

## 快速开始

```bash
# 首次: 安装依赖(本项目已配好国内镜像)
npm install

# 启动
npm start
```

> **桌面快捷方式**: 桌面上已有「DeepSeek Harness」快捷方式, 双击即可启动
> (直接运行 electron.exe, 无需终端、无需 npm)。想放任务栏: 开始后右键任务栏图标 → 固定。

首次启动会生成用户配置(见下文"配置")。

### 配置

配置文件在 Electron 的 userData 目录(`%APPDATA%\dsh-desktop\settings.json`),默认值见 `src/settings.js`:

| 字段 | 默认 | 说明 |
|---|---|---|
| `backendDir` | 自动探测 `~/dsh-app` | dsh 后端所在目录(装有 `@deepseek-ai/dsh` 的项目根) |
| `stopBackendOnQuit` | `true` | 退出时是否停掉本应用启动的后端 |
| `closeToTray` | `false` | 点关闭按钮: `true`=最小化到托盘继续跑, `false`=退出应用 |
| `askOnClose` | `true` | 点关闭按钮时弹窗询问(最小化/退出); 勾选"下次不再询问"后变为 `false` |
| `iconPath` | `''` | 自定义应用图标图片路径(留空=默认图标); 窗口/任务栏/托盘/桌面快捷方式都会生效 |
| `backendTimeoutMs` | `90000` | 等待后端就绪的超时 |

环境变量也可覆盖: `DSH_WEB_URL`(后端地址)、`DSH_DESKTOP_BACKEND_DIR`、`DSH_DESKTOP_NODE`、`DSH_DESKTOP_USERDATA`(配置目录, 测试/多实例用)。

## 目录结构

```
dsh-desktop/
├─ src/
│  ├─ main.js           # 主进程: 后端管理 / 窗口 / 托盘 / 生命周期 / 壳窗口 / IPC
│  ├─ shell-preload.js  # 关闭询问弹窗的安全桥
│  ├─ preload.js        # 主窗口安全桥 (含 DSH「界面设置」页用的设置 API)
│  ├─ settings.js       # 用户配置读写
│  └─ renderer/         # 桌面壳自己的界面
│     ├─ index.html     # 加载页
│     ├─ style.css      # 加载页样式
│     ├─ shell.css      # 弹窗主题
│     └─ close-dialog.html/js  # 关闭询问弹窗
├─ bundle/dsh-desktop-interface/  # DSH 界面内「界面设置」页插件 (挂载于 web profile)
├─ assets/icon.png / icon.ico  # 窗口/托盘/快捷方式图标
└─ package.json
```

## 以后想自己加东西?从这里入手

### 1. 改"桌面壳"的界面(加载页/主题)
直接改 `src/renderer/` 三个文件即可,改完 `npm start` 看效果。它只在你启动/等待后端时显示。

### 2. 改 DSH 本身的界面(聊天窗口、面板、工具)
这跟桌面壳无关——DSH 的 Web UI 有自己的一套**客户端插件系统**(主题 Token、Slot 面板、Tool 卡片等)。在 DSH 里做客户端插件,刷新即生效,桌面壳完全兼容。

### 3. 给桌面壳加新功能(托盘菜单、通知、快捷键、设置项)
- **托盘菜单**: 改 `src/main.js` 里的 `createTray()` 的 `Menu.buildFromTemplate`。
- **系统通知**: 主进程里 `new Notification({...})`,或渲染进程用 Web Notification。
- **新的设置项**: 在 `src/settings.js` 的 `DEFAULTS` 加一个字段即可;若要暴露到 DSH 界面, 在 `bundle/dsh-desktop-interface/lib/client.js` 的「界面设置」页里加对应控件。
- **渲染进程 ↔ 主进程通信**: 在 `src/preload.js` 暴露新通道,在 `main.js` 用 `ipcMain.handle` 实现。
- **后端自动重启**: `main.js` 里 `backendProc.on('exit')` 已经留了位置,加重启逻辑即可。

### 4. 打包成安装程序(可选)
装 `electron-builder` 后:

```bash
npm i -D electron-builder
npx electron-builder --win
```

产物在 `dist/`。注意打包时**不会把 dsh 后端打进安装包**——目标机器仍需 `npm install @deepseek-ai/dsh`(或安装你自己的 dsh-app),桌面壳通过 `backendDir` 找到它。

## 常见问题

- **提示"未找到 dsh CLI"**: 在 `settings.json` 里把 `backendDir` 指向装有 `@deepseek-ai/dsh` 的项目根目录。
- **后端没起来 / 想查日志**: 看 `%APPDATA%\dsh-desktop\dsh-backend.log`。
- **和 cmd 里跑的后端端口冲突**: 不会冲突——检测到 3080 已有实例时桌面壳直接复用,不重复启动。

## License

MIT
