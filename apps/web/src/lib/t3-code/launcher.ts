import { T3_CODE_WEB_ORIGIN } from "./links";
import type {
  T3CodeLaunchMode,
  T3CodeLaunchResult,
  T3CodeLaunchTarget,
} from "./types";

const T3_CODE_PROTOCOL_RE = /^t3code(?:-[a-z]+)?:$/i;

type NookDesktopWindow = Window & {
  __NOOK_DESKTOP__?: boolean;
};

type LauncherRuntime = {
  win?: NookDesktopWindow | null;
  doc?: Document | null;
  webOrigin?: string;
};

export function isNookDesktop(
  win: NookDesktopWindow | null | undefined = typeof window !== "undefined"
    ? (window as NookDesktopWindow)
    : null,
): boolean {
  return Boolean(win?.__NOOK_DESKTOP__);
}

export function isAllowedT3CodeLaunchUrl(
  rawUrl: string,
  webOrigin = T3_CODE_WEB_ORIGIN,
): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (T3_CODE_PROTOCOL_RE.test(parsed.protocol)) {
      return true;
    }
    const allowedOrigin = new URL(webOrigin).origin;
    return (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      parsed.origin === allowedOrigin &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
}

export function openT3CodeUrl(
  rawUrl: string,
  runtime?: LauncherRuntime,
): boolean {
  const win =
    runtime?.win !== undefined
      ? runtime.win
      : typeof window !== "undefined"
        ? (window as NookDesktopWindow)
        : null;
  const doc =
    runtime?.doc !== undefined
      ? runtime.doc
      : typeof document !== "undefined"
        ? document
        : null;

  if (!win || !isAllowedT3CodeLaunchUrl(rawUrl, runtime?.webOrigin)) {
    return false;
  }

  const parsed = new URL(rawUrl);
  const isCustomScheme = T3_CODE_PROTOCOL_RE.test(parsed.protocol);

  try {
    // Inside Nook Desktop (Electrobun), window.open fires new-window-open and
    // hands the URL to Utils.openExternal without reloading the current page.
    if (!isCustomScheme || isNookDesktop(win)) {
      win.open(parsed.href, "_blank", "noopener,noreferrer");
      return true;
    }

    if (doc?.body) {
      const anchor = doc.createElement("a");
      anchor.href = parsed.href;
      anchor.rel = "noopener noreferrer";
      anchor.style.display = "none";
      doc.body.appendChild(anchor);
      try {
        anchor.click();
      } finally {
        anchor.remove();
      }
      return true;
    }

    win.open(parsed.href, "_blank", "noopener,noreferrer");
    return true;
  } catch {
    return false;
  }
}

export function launchT3CodeTarget(
  target: T3CodeLaunchTarget,
  mode: T3CodeLaunchMode = "desktop",
  runtime?: LauncherRuntime,
): T3CodeLaunchResult {
  const url = mode === "web" ? target.webUrl : target.desktopUrl;
  if (!isAllowedT3CodeLaunchUrl(url, runtime?.webOrigin)) {
    return { ok: false, reason: "invalid-url", target };
  }
  const launched = openT3CodeUrl(url, runtime);
  if (!launched) {
    return { ok: false, reason: "launch-failed", target };
  }
  return { ok: true, target, mode, url };
}
