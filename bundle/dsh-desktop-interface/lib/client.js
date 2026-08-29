window.__ModuleLoader__.load({
	id: "dsh-desktop-interface",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;

		let React = require("react");

		//#region styles (与 DSH 界面同主题)
		const css = [
			".ddi-section{display:flex;flex-direction:column;gap:2px;padding:2px 4px 24px}",
			".ddi-title{font-size:14px;font-weight:600;color:var(--dsw-alias-label-primary);padding:10px 4px 4px}",
			".ddi-hint{font-size:12px;color:var(--dsw-alias-label-secondary,#8b91a7);line-height:1.7;padding:2px 4px}",
			".ddi-row{display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:10px;cursor:pointer;font-size:13px;color:var(--dsw-alias-label-primary)}",
			".ddi-row:hover{background:var(--dsw-alias-interactive-bg-hover)}",
			".ddi-row input{accent-color:var(--dsw-alias-accent-1,#4f8cff);width:15px;height:15px;cursor:pointer}",
			".ddi-icongroup{display:flex;align-items:center;gap:12px;padding:8px 4px 4px}",
			".ddi-preview{width:46px;height:46px;border-radius:12px;background:var(--dsw-alias-interactive-bg-hover);object-fit:contain;flex:none}",
			".ddi-btn{background:transparent;color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-1,#2a2f3d);border-radius:8px;padding:6px 12px;font-size:12px;font-family:inherit;cursor:pointer}",
			".ddi-btn:hover{background:var(--dsw-alias-interactive-bg-hover)}",
			".ddi-warn{font-size:12px;color:var(--dsw-alias-label-secondary,#8b91a7);line-height:1.7;padding:12px 4px}",
			// ---- 左栏额度条 ----
			".ddq-wrap{display:flex;flex-direction:column;align-items:center;gap:5px;padding:6px 4px}",
			".ddq-meter{position:relative;width:14px;height:78px;border-radius:7px;background:var(--dsw-alias-interactive-bg-hover);overflow:hidden;flex:none;cursor:pointer}",
			".ddq-fill{position:absolute;left:0;right:0;bottom:0;border-radius:7px;transition:height .5s ease;background:linear-gradient(180deg,var(--ddq-c1,#3ddc84),var(--ddq-c2,#2ea86b))}",
			".ddq-label{font-size:10px;line-height:1.25;color:var(--dsw-alias-label-secondary,#8b91a7);text-align:center;max-width:64px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
			".ddq-label b{color:var(--dsw-alias-label-primary);font-weight:600}",
			// ---- 界面背景 ----
			"body.ddq-bg::before{content:\"\";position:fixed;inset:-14px;z-index:-1;background-image:var(--ddq-bg-url,url(\"/api/dsh-desktop/background\"));background-size:var(--ddq-size,cover);background-position:var(--ddq-pos-x,50%) var(--ddq-pos-y,50%);background-repeat:no-repeat;pointer-events:none;transition:filter .4s ease}",
			"body.ddq-bg.ddq-frosted::before{filter:blur(6px) brightness(.85) saturate(1.15)}",
			// 壁纸毛玻璃: 透明窗口看到桌面; 半透明纱幔 + 噪点模拟磨砂玻璃 (强度由 --ddq-veil 控制)
			"body.ddq-wallpaper-glass::after{content:\"\";position:fixed;inset:0;z-index:-1;background:rgba(10,13,22,var(--ddq-veil,0.34));pointer-events:none}",
			"body.ddq-wallpaper-glass::before{content:\"\";position:fixed;inset:0;z-index:-1;background-image:url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='140' height='140' filter='url(%23n)' opacity='0.55'/></svg>\");opacity:0.05;pointer-events:none}",
			"input[type=\"range\"]{accent-color:var(--dsw-alias-accent-1,#4f8cff)}",
			// ---- 顶部窗口控制条 (窗口始终透明无边框): 拖动区 + 右上角 最小化/全屏/关闭 ----
			"body{padding-top:34px}",
			"#ddq-winbar{position:fixed;top:0;left:0;right:0;height:34px;z-index:2147483646;display:flex;align-items:stretch;justify-content:flex-end;background:rgba(14,17,26,0.82);-webkit-app-region:drag;user-select:none;box-shadow:0 1px 0 rgba(255,255,255,0.05)}",
			"#ddq-winbar button{width:46px;height:100%;border:none;background:transparent;color:rgba(230,233,242,0.82);font-size:14px;cursor:pointer;-webkit-app-region:no-drag;padding:0;display:flex;align-items:center;justify-content:center;font-family:inherit;transition:background .12s ease}",
			"#ddq-winbar button:hover{background:rgba(255,255,255,0.12)}",
			"#ddq-winbar button:active{background:rgba(255,255,255,0.2)}",
			"#ddq-winbar button.close:hover{background:rgba(232,72,66,0.9);color:#fff}",
			"#ddq-winbar button.close:active{background:rgba(200,60,55,0.95);color:#fff}",
			".ddq-bg-preview{width:100%;height:120px;border-radius:10px;background:var(--dsw-alias-interactive-bg-hover);border:1px solid var(--dsw-alias-border-l1,#2a2f3d);overflow:hidden;position:relative;cursor:grab;touch-action:none}",
			".ddq-bg-preview.dragging{cursor:grabbing}",
			".ddq-bg-preview .img{position:absolute;inset:0;background-image:var(--ddq-bg-url,url(\"/api/dsh-desktop/background\"));background-size:var(--ddq-size,cover);background-position:var(--ddq-pos-x,50%) var(--ddq-pos-y,50%);background-repeat:no-repeat}",
			".ddq-bg-preview .hint{position:absolute;left:50%;bottom:6px;transform:translateX(-50%);font-size:11px;color:#fff;background:rgba(0,0,0,.45);border-radius:6px;padding:2px 8px;pointer-events:none}",
			".ddq-bg-empty{width:100%;height:96px;border-radius:10px;background:var(--dsw-alias-interactive-bg-hover);border:1px dashed var(--dsw-alias-border-l1,#2a2f3d);display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-secondary,#8b91a7);font-size:12px}",
			".ddq-select{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l1,#2a2f3d);border-radius:8px;padding:5px 8px;font-size:12px;font-family:inherit;cursor:pointer}"
		].join("\n");
		const tagId = "dsh-desktop-interface/style";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-desktop-interface";
			tag.dataset.pluginCss = tagId;
			tag.textContent = css;
			document.head.appendChild(tag);
		}
		//#endregion

		/** 桌面壳桥: 仅在我 harness 桌面端的窗口里存在 (window.dshDesktop, 由 preload 注入) */
		function bridge() {
			return (typeof window !== "undefined" && window.dshDesktop) || null;
		}

		// ---------------------------------------------------------------------
		// 界面背景 (图片 + 毛玻璃半透明)
		// ---------------------------------------------------------------------

		let themeSvc = null;
		let bgOverrideDisposer = null;

		/** 背景 token 覆盖: 毛玻璃 = 面板半透明; 非毛玻璃 = 只透底色、面板不透明 */
		function bgTokenOverrides(frosted) {
			if (frosted) {
				return {
					"--dsw-alias-bg-base": { light: "rgba(0,0,0,0)", dark: "rgba(0,0,0,0)" },
					"--dsw-alias-bg-layer-1": { light: "rgba(12,14,22,0.55)", dark: "rgba(12,14,22,0.55)" },
					"--dsw-alias-bg-layer-2": { light: "rgba(12,14,22,0.65)", dark: "rgba(12,14,22,0.65)" },
					"--dsw-alias-bg-overlay": { light: "rgba(8,9,15,0.78)", dark: "rgba(8,9,15,0.78)" },
					"--dsw-specific-sidebar-fill": { light: "rgba(10,11,18,0.5)", dark: "rgba(10,11,18,0.5)" }
				};
			}
			return {
				"--dsw-alias-bg-base": { light: "rgba(0,0,0,0)", dark: "rgba(0,0,0,0)" }
			};
		}

		/** 右上角窗口控制条: 无边框窗口, 整条可拖动移动窗口, 右侧 最小化/全屏/关闭 按钮 */
		let winBarEl = null;
		function ensureWindowControls() {
			if (typeof document === "undefined" || !document.body || winBarEl) return;
			winBarEl = document.createElement("div");
			winBarEl.id = "ddq-winbar";
			winBarEl.innerHTML =
				'<button type="button" data-a="min" title="最小化">&#8211;</button>' +
				'<button type="button" data-a="max" title="最大化 / 还原">&#9633;</button>' +
				'<button type="button" class="close" data-a="close" title="关闭">&#10005;</button>';
			winBarEl.addEventListener("click", (e) => {
				const btn = e.target && e.target.closest ? e.target.closest("button[data-a]") : null;
				if (!btn) return;
				const b = bridge();
				if (!b) return;
				if (btn.dataset.a === "min") b.minimizeWindow();
				else if (btn.dataset.a === "max") b.toggleMaximize();
				else if (btn.dataset.a === "close") b.closeWindow();
			});
			document.body.appendChild(winBarEl);
		}

		/** 背景 URL 缓存戳: 只在图片路径变化时才刷新, 避免拖动等操作导致重新加载闪烁 */
		let bgUrlTs = Date.now();
		let bgUrlPath = null;

		/** 根据设置应用/清除背景 (页面加载与设置变更时调用) */
		function applyBackgroundStyle(settings) {
			const wallpaper = !!settings && !!settings.backgroundTransparent;
			const on = !!settings && !wallpaper && !!settings.backgroundEnabled && !!settings.backgroundPath;
			if (typeof document !== "undefined" && document.body) {
				// 窗口控制条 (拖动 + 右上角按钮) 常驻
				ensureWindowControls();
				// 壁纸毛玻璃: 窗口透明 + 页面全透明, 直接看到桌面
				document.body.classList.toggle("ddq-wallpaper-glass", wallpaper);
				document.body.classList.toggle("ddq-bg", on);
				document.body.classList.toggle("ddq-frosted", on && !!settings.backgroundFrosted);
				document.body.style.setProperty("--ddq-size", settings && settings.backgroundFit === "contain" ? "contain" : "cover");
				document.body.style.setProperty("--ddq-pos-x", (settings && typeof settings.backgroundPosX === "number" ? settings.backgroundPosX : 50) + "%");
				document.body.style.setProperty("--ddq-pos-y", (settings && typeof settings.backgroundPosY === "number" ? settings.backgroundPosY : 50) + "%");
				// 仅在图片路径变化时换时间戳 (换图立即生效; 拖动/磨砂调整不重新加载)
				const path = settings && settings.backgroundPath;
				if (path !== bgUrlPath) {
					bgUrlTs = Date.now();
					bgUrlPath = path || null;
				}
				document.body.style.setProperty("--ddq-bg-url", "url(\"/api/dsh-desktop/background?t=" + bgUrlTs + "\")");
				// 磨砂强度: 纱幔透明度 (0-1)
				document.body.style.setProperty("--ddq-veil", String((settings && typeof settings.wallpaperFrost === "number" ? settings.wallpaperFrost : 34) / 100));
			}
			if (bgOverrideDisposer) {
				try { bgOverrideDisposer(); } catch {}
				bgOverrideDisposer = null;
			}
			if (!themeSvc) return;
			try {
				if (wallpaper) {
					// 完全透明: 所有背景 token 归零, 让桌面透进来, 由 ddq-wallpaper-glass 的 backdrop 模糊呈现毛玻璃
					bgOverrideDisposer = themeSvc.overrideTokens("dsh-desktop-interface", {
						"--dsw-alias-bg-base": { light: "rgba(0,0,0,0)", dark: "rgba(0,0,0,0)" },
						"--dsw-alias-bg-layer-1": { light: "rgba(0,0,0,0)", dark: "rgba(0,0,0,0)" },
						"--dsw-alias-bg-layer-2": { light: "rgba(0,0,0,0)", dark: "rgba(0,0,0,0)" },
						"--dsw-alias-bg-overlay": { light: "rgba(0,0,0,0)", dark: "rgba(0,0,0,0)" },
						"--dsw-specific-sidebar-fill": { light: "rgba(0,0,0,0)", dark: "rgba(0,0,0,0)" }
					});
				} else if (on) {
					bgOverrideDisposer = themeSvc.overrideTokens("dsh-desktop-interface", bgTokenOverrides(!!settings.backgroundFrosted));
				}
			} catch {}
		}

		// ---------------------------------------------------------------------
		// 「界面设置」设置页 (settings.section)
		// ---------------------------------------------------------------------

		function InterfaceSection() {
			const b = bridge();
			const [preview, setPreview] = React.useState(null);
			const [iconName, setIconName] = React.useState("默认图标");
			const [behavior, setBehavior] = React.useState("ask");
			const [bgOn, setBgOn] = React.useState(false);
			const [bgEnabled, setBgEnabled] = React.useState(false);
			const [frosted, setFrosted] = React.useState(true);
			const [bgTransparent, setBgTransparent] = React.useState(false);
			const [wallpaperFrost, setWallpaperFrost] = React.useState(34);
			const [bgFit, setBgFit] = React.useState("cover");
			const [bgPosX, setBgPosX] = React.useState(50);
			const [bgPosY, setBgPosY] = React.useState(50);
			const [dragging, setDragging] = React.useState(false);
			const bgStageRef = React.useRef(null);
			const bgPosRef = React.useRef({ x: 50, y: 50 });
			const [bgTs, setBgTs] = React.useState(0);

			React.useEffect(() => {
				if (!b) return;
				let alive = true;
				b.getSettings().then((s) => {
					if (!alive || !s) return;
					setBehavior(s.askOnClose === false ? (s.closeToTray ? "minimize" : "exit") : "ask");
					setBgOn(!!s.backgroundPath);
					setBgEnabled(s.backgroundEnabled !== false);
					setFrosted(s.backgroundFrosted !== false);
					setBgTransparent(!!s.backgroundTransparent);
					setWallpaperFrost(typeof s.wallpaperFrost === "number" ? s.wallpaperFrost : 34);
					setBgFit(s.backgroundFit || "cover");
					setBgPosX(typeof s.backgroundPosX === "number" ? s.backgroundPosX : 50);
					setBgPosY(typeof s.backgroundPosY === "number" ? s.backgroundPosY : 50);
					bgPosRef.current = {
						x: typeof s.backgroundPosX === "number" ? s.backgroundPosX : 50,
						y: typeof s.backgroundPosY === "number" ? s.backgroundPosY : 50,
					};
				}).catch(() => {});
				refreshIcon();
				return () => { alive = false };
			}, []);

			function refreshIcon() {
				if (!b) return;
				b.getIconPreview().then((p) => {
					if (!p) return;
					setPreview(p.dataUrl || null);
					setIconName(p.name || "默认图标");
				}).catch(() => {});
			}

			function onBehavior(v) {
				setBehavior(v);
				if (!b) return;
				b.updateSettings(v === "ask" ? { askOnClose: true } : { askOnClose: false, closeToTray: v === "minimize" });
			}

			async function onPick() {
				if (!b) return;
				const r = await b.pickIcon();
				if (r && !r.canceled && r.path) {
					b.applyIcon(r.path);
					refreshIcon();
				}
			}

			function onReset() {
				if (!b) return;
				b.resetIcon();
				refreshIcon();
			}

			// ---- 背景 ----
			function reapplyBg(patch) {
				if (!b) return;
				b.getSettings().then((s) => applyBackgroundStyle({ ...(s || {}), ...patch })).catch(() => {});
			}

			async function onPickBackground() {
				if (!b) return;
				const r = await b.pickBackground();
				if (r && !r.canceled && r.path) {
					b.applyBackground(r.path);
					b.updateSettings({ backgroundEnabled: true, backgroundTransparent: false });
					setBgOn(true);
					setBgEnabled(true);
					setBgTransparent(false);
					reapplyBg({ backgroundPath: r.path, backgroundEnabled: true, backgroundTransparent: false });
					setBgTs(Date.now());
				}
			}

			function onResetBackground() {
				if (!b) return;
				b.resetBackground(); // 真正删除图片
				b.updateSettings({ backgroundEnabled: false });
				setBgOn(false);
				setBgEnabled(false);
				reapplyBg({ backgroundPath: "", backgroundEnabled: false });
			}

			function onToggleFrosted(e) {
				const v = e.target.checked;
				setFrosted(v);
				if (!b) return;
				b.setBackgroundFrosted(v);
				reapplyBg({ backgroundFrosted: v });
			}

			function onBgMode(mode) {
				if (!b) return;
				if (mode === "transparent") {
					// 桌面壁纸毛玻璃: 窗口始终透明, 切换纯页面操作, 即时生效无需重启
					setBgTransparent(true);
					b.updateSettings({ backgroundTransparent: true });
					reapplyBg({ backgroundTransparent: true });
				} else if (mode === "image") {
					// 图片背景: 先确认是否已有保存的图片
					b.getSettings().then((s) => {
						if (!s || !s.backgroundPath) {
							// 从未设置过: 弹选择器
							b.pickBackground().then((r) => {
								if (r && !r.canceled && r.path) {
									b.applyBackground(r.path);
									b.updateSettings({ backgroundEnabled: true, backgroundTransparent: false });
									setBgOn(true);
									setBgEnabled(true);
									setBgTransparent(false);
									reapplyBg({ backgroundPath: r.path, backgroundEnabled: true, backgroundTransparent: false });
									setBgTs(Date.now());
								}
							});
							return;
						}
						// 有上次的图片: 直接启用并沿用
						setBgOn(true);
						setBgEnabled(true);
						setBgTransparent(false);
						b.updateSettings({ backgroundEnabled: true, backgroundTransparent: false });
						reapplyBg({ backgroundEnabled: true, backgroundTransparent: false });
					}).catch(() => {});
				} else {
					// 关闭背景: 只隐藏, 保留图片路径, 切回即恢复
					setBgEnabled(false);
					setBgTransparent(false);
					b.updateSettings({ backgroundEnabled: false, backgroundTransparent: false });
					reapplyBg({ backgroundEnabled: false, backgroundTransparent: false });
				}
			}

			function onBgFit(e) {
				const v = e.target.value;
				setBgFit(v);
				if (!b) return;
				b.updateSettings({ backgroundFit: v });
				reapplyBg({ backgroundFit: v });
			}

			function onFrostChange(e) {
				const v = Number(e.target.value);
				setWallpaperFrost(v);
				if (!b) return;
				b.updateSettings({ wallpaperFrost: v });
				reapplyBg({ wallpaperFrost: v }); // 纯 CSS 变量, 即时生效
			}

			// 拖动预览图调整背景显示区域
			function onStagePointerDown(e) {
				if (!bgOn || e.button !== 0 && e.pointerType === "mouse") return;
				e.preventDefault();
				setDragging(true);
				const el = bgStageRef.current;
				if (el && el.setPointerCapture) {
					try { el.setPointerCapture(e.pointerId) } catch {}
				}
				const move = (ev) => {
					const rect = el.getBoundingClientRect();
					if (!rect.width || !rect.height) return;
					const x = Math.round(((ev.clientX - rect.left) / rect.width) * 100);
					const y = Math.round(((ev.clientY - rect.top) / rect.height) * 100);
					const nx = Math.min(100, Math.max(0, x));
					const ny = Math.min(100, Math.max(0, y));
					bgPosRef.current = { x: nx, y: ny };
					setBgPosX(nx);
					setBgPosY(ny);
					reapplyBg({ backgroundPosX: nx, backgroundPosY: ny }); // 实时预览
				};
				const up = () => {
					setDragging(false);
					if (el && el.releasePointerCapture) {
						try { el.releasePointerCapture(e.pointerId) } catch {}
					}
					if (b) b.updateSettings({ backgroundPosX: bgPosRef.current.x, backgroundPosY: bgPosRef.current.y }); // 松手落盘
					window.removeEventListener("pointermove", move);
					window.removeEventListener("pointerup", up);
					window.removeEventListener("pointercancel", up);
				};
				window.addEventListener("pointermove", move);
				window.addEventListener("pointerup", up);
				window.addEventListener("pointercancel", up);
			}

			function onBgPosReset() {
				bgPosRef.current = { x: 50, y: 50 };
				setBgPosX(50);
				setBgPosY(50);
				if (!b) return;
				b.updateSettings({ backgroundPosX: 50, backgroundPosY: 50 });
				reapplyBg({ backgroundPosX: 50, backgroundPosY: 50 });
			}

			function onSetDesktopWallpaper() {
				if (!b) return;
				b.setDesktopWallpaper().then((r) => {
					if (!r || !r.ok) {
						alert("设置桌面壁纸失败, 请确认已选择背景图片。");
					} else {
						alert("已成功设为桌面壁纸!");
					}
				}).catch(() => alert("设置桌面壁纸失败。"));
			}

			if (!b) {
				return React.createElement("div", { className: "ddi-warn" },
					"此设置需要在 my harness 桌面端窗口中打开才能使用。");
			}

			return React.createElement("div", { className: "ddi-section" },
				React.createElement("div", { className: "ddi-title" }, "应用图标"),
				React.createElement("div", { className: "ddi-icongroup" },
					preview
						? React.createElement("img", { className: "ddi-preview", src: preview, alt: "图标预览" })
						: React.createElement("div", { className: "ddi-preview" }),
					React.createElement("div", { style: { flex: 1, minWidth: 0 } },
						React.createElement("div", { style: { fontSize: 13, color: "var(--dsw-alias-label-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginBottom: 6 } }, iconName),
						React.createElement("div", { style: { display: "flex", gap: 8 } },
							React.createElement("button", { className: "ddi-btn", onClick: onPick }, "选择图片…"),
							React.createElement("button", { className: "ddi-btn", onClick: onReset }, "恢复默认")
						)
					)
				),
				React.createElement("div", { className: "ddi-hint" }, "支持 png / jpg / ico 等图片; 更换后窗口、任务栏、托盘与桌面快捷方式图标即时生效, 并自动适配尺寸。"),

				React.createElement("div", { className: "ddi-title" }, "界面背景"),
				["none", "image", "transparent"].map((m) =>
					React.createElement("label", { key: m, className: "ddi-row" },
						React.createElement("input", {
							type: "radio",
							name: "ddi-bgmode",
							value: m,
							checked: m === "transparent" ? bgTransparent : m === "image" ? (!bgTransparent && bgEnabled) : (!bgTransparent && !bgEnabled),
							onChange: () => onBgMode(m),
						}),
						React.createElement("span", null,
							m === "none" ? "关闭背景" : m === "image" ? "图片背景" : "桌面壁纸毛玻璃(看到桌面壁纸)")
					)
				),
				bgTransparent
					? React.createElement(React.Fragment, null,
						React.createElement("div", { className: "ddi-hint", style: { paddingTop: 6 } },
							"窗口变为透明, 直接看到你的桌面壁纸(动态壁纸也能实时呈现), 叠加磨砂效果。切换即时生效, 无需重启。切回图片背景时会沿用上次的图片。"),
						React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 10, marginTop: 10, padding: "0 4px" } },
							React.createElement("span", { style: { fontSize: 12, color: "var(--dsw-alias-label-secondary)", flex: "none" } }, "磨砂强度"),
							React.createElement("input", {
								type: "range",
								min: 0,
								max: 100,
								value: wallpaperFrost,
								onChange: onFrostChange,
								style: { flex: 1 },
							}),
							React.createElement("span", { style: { fontSize: 12, minWidth: 34, textAlign: "right", color: "var(--dsw-alias-label-secondary)" } }, wallpaperFrost + "%")
						),
						React.createElement("div", { className: "ddi-hint" }, "越高磨砂感越强、越暗, 文字更清晰; 越低越透亮。拖动即时生效。")
					)
					: React.createElement(React.Fragment, null,
						bgOn
							? React.createElement("div", {
								ref: bgStageRef,
								className: "ddq-bg-preview" + (dragging ? " dragging" : ""),
								style: { marginTop: 6, "--ddq-size": bgFit === "contain" ? "contain" : "cover", "--ddq-pos-x": bgPosX + "%", "--ddq-pos-y": bgPosY + "%" },
								onPointerDown: onStagePointerDown,
							},
								React.createElement("div", { className: "img" }),
								React.createElement("div", { className: "hint" }, "拖动调整显示区域")
							)
							: React.createElement("div", { className: "ddq-bg-empty" }, "未设置背景图片"),
						React.createElement("div", { style: { display: "flex", gap: 8, marginTop: 8 } },
							React.createElement("button", { className: "ddi-btn", onClick: onPickBackground }, "选择图片…"),
							React.createElement("button", { className: "ddi-btn", onClick: onResetBackground, disabled: !bgOn }, "恢复默认"),
							React.createElement("button", { className: "ddi-btn", onClick: onBgPosReset, disabled: !bgOn }, "位置居中")
						),
						React.createElement("div", { style: { display: "flex", gap: 8, marginTop: 8, alignItems: "center" } },
							React.createElement("select", { className: "ddq-select", value: bgFit, onChange: onBgFit, disabled: !bgOn },
								React.createElement("option", { value: "cover" }, "铺满裁剪"),
								React.createElement("option", { value: "contain" }, "完整显示")
							),
							React.createElement("button", { className: "ddi-btn", onClick: onSetDesktopWallpaper, disabled: !bgOn },
								"设为桌面壁纸")
						),
						React.createElement("label", { className: "ddi-row", style: { marginTop: 6 } },
							React.createElement("input", { type: "checkbox", checked: frosted, disabled: !bgOn, onChange: onToggleFrosted }),
							React.createElement("span", null, "毛玻璃半透明(面板半透明 + 图片模糊)")
						),
						React.createElement("div", { className: "ddi-hint" }, "直接在预览图上拖动, 选择背景图片的显示区域, 界面背景会同步跟随。"),
						React.createElement("div", { className: "ddi-hint" }, "「设为桌面壁纸」会把这张图设为 Windows 桌面壁纸——如果你的壁纸被搜狗输入法等卡在旧图上无法更换, 用它即可强制改回。")
					),

				React.createElement("div", { className: "ddi-title" }, "关闭行为"),
				React.createElement("div", { className: "ddi-hint", style: { paddingBottom: 2 } }, "点击窗口关闭按钮 (✕) 时:"),
				["ask", "minimize", "exit"].map((v) =>
					React.createElement("label", { key: v, className: "ddi-row" },
						React.createElement("input", {
							type: "radio",
							name: "ddi-close",
							value: v,
							checked: behavior === v,
							onChange: () => onBehavior(v),
						}),
						React.createElement("span", null,
							v === "ask" ? "每次都询问我" : v === "minimize" ? "最小化到托盘继续运行" : "直接退出应用")
					)
				)
			);
		}

		// ---------------------------------------------------------------------
		// 左栏纵向额度条 (sidebar.footer.action)
		// ---------------------------------------------------------------------

		const QUOTA_POLL_MS = 60_000;
		const PEAK_KEY = "dsh-quota-peak";

		/** 额度颜色分级: >=50% 绿, >=20% 黄, <20% 红 */
		function levelColor(ratio) {
			if (ratio >= 0.5) return { c1: "#3ddc84", c2: "#2ea86b" };
			if (ratio >= 0.2) return { c1: "#f5b83d", c2: "#d98f1f" };
			return { c1: "#ff6b5e", c2: "#d9483b" };
		}

		function fmtAmount(n) {
			return n.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		}

		function QuotaMeter(props) {
			const wide = !!props.wide;
			const [data, setData] = React.useState(null); // null=加载中
			const [peak, setPeak] = React.useState(0);

			const load = React.useCallback(async () => {
				try {
					const res = await fetch("/api/dsh-desktop/quota", { cache: "no-store" });
					const json = await res.json();
					setData(json);
					if (json && json.available) {
						let p = 0;
						try { p = Number(localStorage.getItem(PEAK_KEY) || "0") || 0; } catch {}
						const next = Math.max(p, json.total);
						try { localStorage.setItem(PEAK_KEY, String(next)); } catch {}
						setPeak(next);
					}
				} catch {
					setData({ available: false, reason: "fetch-failed" });
				}
			}, []);

			React.useEffect(() => {
				load();
				let id = null;
				if (typeof window !== "undefined" && typeof window.setInterval === "function") {
					id = window.setInterval(load, QUOTA_POLL_MS);
				}
				return () => { if (id !== null) window.clearInterval(id) };
			}, [load]);

			// 状态文案 / 填充比例
			let ratio = 0;
			let label = "…";
			let title = "额度加载中…";
			let color = levelColor(0);
			if (data === null) {
				// 加载中
			} else if (!data.available) {
				const reasonText = data.reason === "no-api-key" ? "未配置 API Key" : "额度查询不可用";
				label = "—";
				title = reasonText + " (点击重试)";
				color = { c1: "#5a6172", c2: "#454b59" };
			} else {
				const base = Math.max(peak, data.total);
				ratio = base > 0 ? Math.min(1, Math.max(0, data.total / base)) : 0;
				color = levelColor(ratio);
				const sym = data.currency === "CNY" ? "¥" : data.currency + " ";
				label = sym + fmtAmount(data.total);
				title = `剩余额度 ${sym}${fmtAmount(data.total)} · 已消耗 ${sym}${fmtAmount(Math.max(0, base - data.total))} · 充值 ${sym}${fmtAmount(data.toppedUp)} (点击刷新)`;
			}

			const meter = React.createElement("div", {
				className: "ddq-meter",
				title,
				onClick: load,
			}, React.createElement("div", {
				className: "ddq-fill",
				style: { height: Math.round(ratio * 100) + "%", "--ddq-c1": color.c1, "--ddq-c2": color.c2 },
			}));

			if (!wide) {
				return React.createElement("div", { className: "ddq-wrap" }, meter);
			}
			return React.createElement("div", { className: "ddq-wrap" },
				meter,
				React.createElement("div", { className: "ddq-label" }, label)
			);
		}

		// ---------------------------------------------------------------------
		// 注册
		// ---------------------------------------------------------------------

		function apply(ctx) {
			const slots = ctx.get("slots");
			if (slots === undefined) return;

			// 主题服务: 毛玻璃背景需要覆盖背景 token
			themeSvc = ctx.get("theme") || null;

			// 「界面设置」设置页
			slots.inject("settings.section", () => slots.register(
				{ name: "settings.section", id: "interface", order: 25, label: () => "界面设置" },
				() => React.createElement(InterfaceSection, null)
			));

			// 左栏底部纵向额度条 (紧挨设置按钮旁)
			slots.inject("sidebar.footer.action", () => slots.register(
				{ name: "sidebar.footer.action", id: "quota-meter", order: 10, label: () => "余额" },
				(props) => React.createElement(QuotaMeter, { wide: props.wide })
			));

			// 页面加载时应用已保存的背景设置 (桌面端窗口里有 bridge)
			const b = bridge();
			if (b) {
				b.getSettings().then((s) => { if (s) applyBackgroundStyle(s) }).catch(() => {});
			}
		}

		exports.apply = apply;
		return module.exports;
	}
});
