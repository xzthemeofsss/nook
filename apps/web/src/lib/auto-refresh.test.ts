import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { startAutoRefresh } from "./auto-refresh";

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

describe("startAutoRefresh", () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  it("reloads when a newer buildId is detected on focus", async () => {
    const reload = vi.fn();
    let currentTime = 100_000;
    const stop = startAutoRefresh({
      currentBuildId: "build-1",
      fetchBuildId: vi.fn().mockResolvedValue("build-2"),
      isBusy: () => false,
      reload,
      now: () => currentTime,
      storage: createMemoryStorage(),
    });

    window.dispatchEvent(new Event("focus"));
    await Promise.resolve();

    expect(reload).toHaveBeenCalledTimes(1);
    stop();
  });

  it("does not reload when buildId matches", async () => {
    const reload = vi.fn();
    const stop = startAutoRefresh({
      currentBuildId: "build-1",
      fetchBuildId: vi.fn().mockResolvedValue("build-1"),
      isBusy: () => false,
      reload,
      now: () => 100_000,
      storage: createMemoryStorage(),
    });

    window.dispatchEvent(new Event("focus"));
    await Promise.resolve();

    expect(reload).not.toHaveBeenCalled();
    stop();
  });

  it("defers reload while editing and flushes once editing ends", async () => {
    const reload = vi.fn();
    let busy = true;
    const stop = startAutoRefresh({
      currentBuildId: "build-1",
      fetchBuildId: vi.fn().mockResolvedValue("build-2"),
      isBusy: () => busy,
      reload,
      now: () => 100_000,
      storage: createMemoryStorage(),
    });

    window.dispatchEvent(new Event("focus"));
    await Promise.resolve();
    expect(reload).not.toHaveBeenCalled();

    busy = false;
    document.dispatchEvent(new FocusEvent("focusout"));
    await Promise.resolve();
    expect(reload).toHaveBeenCalledTimes(1);
    stop();
  });

  it("prevents reload loops within the cooldown window", async () => {
    const reload = vi.fn();
    const storage = createMemoryStorage();
    storage.setItem("nook:auto-refresh-at", "95000");

    const stop = startAutoRefresh({
      currentBuildId: "build-1",
      fetchBuildId: vi.fn().mockResolvedValue("build-2"),
      isBusy: () => false,
      reload,
      now: () => 100_000,
      reloadCooldownMs: 30_000,
      storage,
    });

    window.dispatchEvent(new Event("focus"));
    await Promise.resolve();

    expect(reload).not.toHaveBeenCalled();
    stop();
  });

  it("reloads on vite:preloadError when outside cooldown", () => {
    const reload = vi.fn();
    const stop = startAutoRefresh({
      currentBuildId: "build-1",
      fetchBuildId: vi.fn().mockResolvedValue("build-1"),
      isBusy: () => false,
      reload,
      now: () => 100_000,
      storage: createMemoryStorage(),
    });

    const event = new Event("vite:preloadError", { cancelable: true });
    window.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    stop();
  });
});
