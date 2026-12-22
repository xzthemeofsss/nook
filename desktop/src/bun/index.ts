import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import Electrobun, {
	ApplicationMenu,
	BrowserWindow,
	Utils,
} from "electrobun/main";

const DEFAULT_URL = "https://kaneo.neight.site";
const CONFIG_DIR = join(homedir(), ".config", "kaneo-desktop");
const WINDOW_STATE_PATH = join(CONFIG_DIR, "window-state-electrobun.json");

type LocalAuth = {
	email: string;
	password: string;
};

type WindowFrame = {
	x?: number;
	y?: number;
	width: number;
	height: number;
};

function resolveServerUrl(): URL {
	const envUrl = process.env.KANEO_DESKTOP_URL?.trim();
	if (envUrl) {
		try {
			return new URL(envUrl);
		} catch {}
	}
	try {
		const fileUrl = readFileSync(join(CONFIG_DIR, "url"), "utf8").trim();
		if (fileUrl) return new URL(fileUrl);
	} catch {}
	return new URL(DEFAULT_URL);
}

function loadLocalAuth(): LocalAuth | null {
	try {
		const raw = readFileSync(join(CONFIG_DIR, "auth.json"), "utf8");
		const parsed = JSON.parse(raw) as Partial<LocalAuth>;
		if (typeof parsed.email === "string" && typeof parsed.password === "string") {
			return { email: parsed.email, password: parsed.password };
		}
	} catch {}
	return null;
}

function loadWindowFrame(): WindowFrame {
	try {
		const raw = readFileSync(WINDOW_STATE_PATH, "utf8");
		const parsed = JSON.parse(raw) as Partial<WindowFrame>;
		if (
			typeof parsed.width === "number" &&
			typeof parsed.height === "number" &&
			parsed.width >= 600 &&
			parsed.height >= 400
		) {
			return {
				width: parsed.width,
				height: parsed.height,
				...(typeof parsed.x === "number" && typeof parsed.y === "number"
					? { x: parsed.x, y: parsed.y }
					: {}),
			};
		}
	} catch {}
	return { width: 1380, height: 880 };
}

function saveWindowFrame(frame: { x: number; y: number; width: number; height: number }) {
	try {
		if (!existsSync(CONFIG_DIR)) {
			mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
		}
		writeFileSync(WINDOW_STATE_PATH, JSON.stringify(frame, null, 2));
	} catch {}
}

function buildPreloadScript(serverUrl: URL, auth: LocalAuth | null): string {
	const originJs = JSON.stringify(serverUrl.origin);
	const autoLoginPart = auth
		? `(async () => {
  if (window.location.origin !== ${originJs}) return;
  if (sessionStorage.getItem("__kaneo_autologin_attempted")) return;
  try {
    const s = await fetch("/api/auth/get-session", { credentials: "include" });
    const data = s.ok ? await s.json().catch(() => null) : null;
    if (data && data.user) return;
    sessionStorage.setItem("__kaneo_autologin_attempted", "1");
    const res = await fetch("/api/auth/sign-in/email", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: ${JSON.stringify(auth.email)},
        password: ${JSON.stringify(auth.password)},
        rememberMe: true
      })
    });
    if (res.ok) {
      window.location.replace("/dashboard");
    }
  } catch (_) {}
})();`
		: "";

	const titlebarPart = `(() => {
  const applyChrome = () => {
    if (!document.head || document.getElementById("__kaneo_desktop_chrome")) return;
    const style = document.createElement("style");
    style.id = "__kaneo_desktop_chrome";
    style.textContent = \`
      [data-slot="sidebar-header"] {
        padding-top: 34px !important;
        -webkit-app-region: drag;
        --electrobun-app-region: drag;
      }
      header {
        -webkit-app-region: drag;
        --electrobun-app-region: drag;
      }
      [data-slot="sidebar-header"] button,
      [data-slot="sidebar-header"] a,
      [data-slot="sidebar-header"] input,
      [data-slot="sidebar-header"] [role="button"],
      header button,
      header a,
      header input,
      header textarea,
      header select,
      header [role="button"],
      header [contenteditable="true"] {
        -webkit-app-region: no-drag;
        --electrobun-app-region: no-drag;
      }
      #__kaneo_drag_strip {
        position: fixed;
        top: 0;
        left: 76px;
        right: 0;
        height: 12px;
        z-index: 9999;
        -webkit-app-region: drag;
        --electrobun-app-region: drag;
      }
    \`;
    document.head.appendChild(style);
    if (document.body && !document.getElementById("__kaneo_drag_strip")) {
      const strip = document.createElement("div");
      strip.id = "__kaneo_drag_strip";
      strip.className = "electrobun-webkit-app-region-drag";
      document.body.appendChild(strip);
    }
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyChrome, { once: true });
  } else {
    applyChrome();
  }
})();`;

	return `${autoLoginPart}\n${titlebarPart}`;
}

function isInternalUrl(rawUrl: string, allowedHost: string): boolean {
	try {
		const parsed = new URL(rawUrl);
		if (parsed.protocol === "http:" || parsed.protocol === "https:") {
			return parsed.host.toLowerCase() === allowedHost.toLowerCase();
		}
		return true;
	} catch {
		return true;
	}
}

const serverUrl = resolveServerUrl();
const allowedHost = serverUrl.host;
const preloadScript = buildPreloadScript(serverUrl, loadLocalAuth());

let mainWindow: BrowserWindow | null = null;
let currentUrl = serverUrl.toString();

function createMainWindow(): BrowserWindow {
	const frame = loadWindowFrame();
	const win = new BrowserWindow({
		title: "",
		url: serverUrl.toString(),
		frame,
		titleBarStyle: "hiddenInset",
		trafficLightOffset: { x: 14, y: 12 },
		preload: preloadScript,
		sandbox: false,
	});

	let saveTimer: ReturnType<typeof setTimeout> | null = null;
	const scheduleSave = () => {
		if (saveTimer) clearTimeout(saveTimer);
		saveTimer = setTimeout(() => {
			if (mainWindow) {
				saveWindowFrame(mainWindow.getFrame());
			}
		}, 300);
	};

	win.on("resize", scheduleSave);
	win.on("move", scheduleSave);
	win.on("close", () => {
		if (saveTimer) clearTimeout(saveTimer);
		saveWindowFrame(win.getFrame());
		if (mainWindow === win) {
			mainWindow = null;
		}
	});

	win.webview.on("did-navigate", (event: unknown) => {
		const detail = (event as { data?: { detail?: string } })?.data?.detail;
		if (typeof detail === "string" && detail) {
			currentUrl = detail;
		}
	});

	win.webview.on("did-navigate-in-page", (event: unknown) => {
		const detail = (event as { data?: { detail?: string } })?.data?.detail;
		if (typeof detail === "string" && detail) {
			currentUrl = detail;
		}
	});

	win.webview.on("will-navigate", (event: unknown) => {
		const detail = (event as { data?: { detail?: string } })?.data?.detail;
		if (typeof detail === "string" && !isInternalUrl(detail, allowedHost)) {
			Utils.openExternal(detail);
			win.webview.loadURL(currentUrl);
		}
	});

	(win.webview as unknown as { on: (name: string, fn: (e: unknown) => void) => void }).on(
		"new-window-open",
		(event: unknown) => {
			const detail = (event as { data?: { detail?: string | { url?: string } } })?.data
				?.detail;
			const targetUrl = typeof detail === "string" ? detail : detail?.url;
			if (!targetUrl) return;
			if (isInternalUrl(targetUrl, allowedHost)) {
				win.webview.loadURL(targetUrl);
			} else {
				Utils.openExternal(targetUrl);
			}
		},
	);

	mainWindow = win;
	return win;
}

ApplicationMenu.setApplicationMenu([
	{
		label: "Kaneo",
		submenu: [
			{ role: "about", label: "About Kaneo" },
			{ type: "separator" },
			{ role: "hide", label: "Hide Kaneo" },
			{ role: "hideOthers", label: "Hide Others" },
			{ role: "showAll", label: "Show All" },
			{ type: "separator" },
			{ role: "quit", label: "Quit Kaneo" },
		],
	},
	{
		label: "Edit",
		submenu: [
			{ role: "undo" },
			{ role: "redo" },
			{ type: "separator" },
			{ role: "cut" },
			{ role: "copy" },
			{ role: "paste" },
			{ role: "selectAll" },
		],
	},
	{
		label: "View",
		submenu: [
			{ label: "Reload", action: "reload", accelerator: "CmdOrCtrl+R" },
			{ type: "separator" },
			{ label: "Back", action: "back", accelerator: "CmdOrCtrl+[" },
			{ label: "Forward", action: "forward", accelerator: "CmdOrCtrl+]" },
			{ type: "separator" },
			{ label: "Zoom In", action: "zoom-in", accelerator: "CmdOrCtrl+=" },
			{ label: "Zoom Out", action: "zoom-out", accelerator: "CmdOrCtrl+-" },
			{ label: "Actual Size", action: "zoom-reset", accelerator: "CmdOrCtrl+0" },
			{ type: "separator" },
			{
				label: "Open Current Page in Browser",
				action: "open-in-browser",
				accelerator: "CmdOrCtrl+Shift+O",
			},
			{
				label: "Toggle DevTools",
				action: "toggle-devtools",
				accelerator: "Alt+CmdOrCtrl+I",
			},
			{ type: "separator" },
			{ role: "toggleFullScreen" },
		],
	},
	{
		label: "Window",
		submenu: [
			{ role: "minimize" },
			{ role: "zoom" },
			{ type: "separator" },
			{ role: "close" },
		],
	},
]);

ApplicationMenu.on("application-menu-clicked", (event: unknown) => {
	const action = (event as { data?: { action?: string } })?.data?.action;
	if (!action || !mainWindow) return;

	switch (action) {
		case "reload":
			mainWindow.webview.executeJavascript("window.location.reload()");
			break;
		case "back":
			mainWindow.webview.executeJavascript("window.history.back()");
			break;
		case "forward":
			mainWindow.webview.executeJavascript("window.history.forward()");
			break;
		case "zoom-in":
			mainWindow.setPageZoom(Math.min(2.0, mainWindow.getPageZoom() + 0.1));
			break;
		case "zoom-out":
			mainWindow.setPageZoom(Math.max(0.6, mainWindow.getPageZoom() - 0.1));
			break;
		case "zoom-reset":
			mainWindow.setPageZoom(1.0);
			break;
		case "open-in-browser":
			Utils.openExternal(currentUrl);
			break;
		case "toggle-devtools":
			mainWindow.webview.toggleDevTools();
			break;
	}
});

Electrobun.events.on("reopen", () => {
	if (mainWindow) {
		mainWindow.show();
	} else {
		createMainWindow();
	}
});

createMainWindow();
