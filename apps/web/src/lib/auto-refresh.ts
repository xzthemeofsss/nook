import { isEditableTarget } from "@/lib/shortcuts/registry";

const CHECK_INTERVAL_MS = 60_000;
const CHECK_THROTTLE_MS = 30_000;
const RELOAD_COOLDOWN_MS = 30_000;
const RELOAD_STORAGE_KEY = "nook:auto-refresh-at";
const OPEN_DIALOG_SELECTOR =
  '[role="dialog"]:not([data-closed]), [role="alertdialog"]:not([data-closed])';

type AutoRefreshOptions = {
  currentBuildId?: string;
  checkIntervalMs?: number;
  checkThrottleMs?: number;
  reloadCooldownMs?: number;
  fetchBuildId?: () => Promise<string | null>;
  isBusy?: () => boolean;
  reload?: () => void;
  now?: () => number;
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
};

function defaultIsBusy(): boolean {
  if (isEditableTarget(document.activeElement)) return true;
  for (const dialog of document.querySelectorAll(OPEN_DIALOG_SELECTOR)) {
    if (!dialog.closest("[hidden]")) return true;
  }
  return false;
}

async function defaultFetchBuildId(): Promise<string | null> {
  const response = await fetch("/version.json", { cache: "no-cache" });
  if (!response.ok) return null;
  const payload: unknown = await response.json();
  if (
    typeof payload === "object" &&
    payload !== null &&
    "buildId" in payload &&
    typeof payload.buildId === "string"
  ) {
    return payload.buildId;
  }
  return null;
}

function defaultStorage(): Pick<Storage, "getItem" | "setItem"> | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function startAutoRefresh({
  currentBuildId = typeof __BUILD_ID__ === "string" ? __BUILD_ID__ : "",
  checkIntervalMs = CHECK_INTERVAL_MS,
  checkThrottleMs = CHECK_THROTTLE_MS,
  reloadCooldownMs = RELOAD_COOLDOWN_MS,
  fetchBuildId = defaultFetchBuildId,
  isBusy = defaultIsBusy,
  reload = () => window.location.reload(),
  now = () => Date.now(),
  storage = defaultStorage(),
}: AutoRefreshOptions = {}): () => void {
  if (!currentBuildId) return () => {};

  let lastCheckedAt = 0;
  let pendingReload = false;
  let inFlight = false;

  const canReload = () => {
    try {
      const raw = storage?.getItem(RELOAD_STORAGE_KEY);
      const previous = raw ? Number(raw) : Number.NaN;
      return !Number.isFinite(previous) || now() - previous >= reloadCooldownMs;
    } catch {
      return true;
    }
  };

  const triggerReload = () => {
    if (!canReload()) return;
    try {
      storage?.setItem(RELOAD_STORAGE_KEY, String(now()));
    } catch {
      // Ignore storage failures in restricted WebViews.
    }
    reload();
  };

  const tryFlushReload = () => {
    if (!pendingReload || isBusy()) return;
    pendingReload = false;
    triggerReload();
  };

  const checkForUpdate = async (force = false) => {
    if (inFlight) return;
    if (pendingReload) {
      tryFlushReload();
      return;
    }
    const timestamp = now();
    if (!force && timestamp - lastCheckedAt < checkThrottleMs) return;
    lastCheckedAt = timestamp;
    inFlight = true;
    try {
      const latestBuildId = await fetchBuildId();
      if (!latestBuildId || latestBuildId === currentBuildId) return;
      if (isBusy()) {
        pendingReload = true;
        return;
      }
      triggerReload();
    } catch {
      // Offline or transient proxy restart; retry on next trigger.
    } finally {
      inFlight = false;
    }
  };

  const handleVisibilityChange = () => {
    if (document.visibilityState === "visible") {
      void checkForUpdate();
    }
  };

  const handleFocus = () => {
    void checkForUpdate();
  };

  const handleFocusOut = () => {
    if (!pendingReload) return;
    queueMicrotask(tryFlushReload);
  };

  const handlePreloadError = (event: Event) => {
    if (!canReload()) return;
    event.preventDefault();
    triggerReload();
  };

  const intervalId = window.setInterval(() => {
    if (document.visibilityState === "visible") {
      void checkForUpdate(true);
    }
  }, checkIntervalMs);

  document.addEventListener("visibilitychange", handleVisibilityChange);
  window.addEventListener("focus", handleFocus);
  document.addEventListener("focusout", handleFocusOut);
  window.addEventListener("vite:preloadError", handlePreloadError);

  return () => {
    window.clearInterval(intervalId);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    window.removeEventListener("focus", handleFocus);
    document.removeEventListener("focusout", handleFocusOut);
    window.removeEventListener("vite:preloadError", handlePreloadError);
  };
}
