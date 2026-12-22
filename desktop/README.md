# Kaneo Desktop (Electrobun v2)

Native macOS desktop shell for self-hosted Kaneo built with **Electrobun 2 + Bun + TypeScript** (uses macOS native WKWebView, zero Rust required).

## Features
- Connects to `https://kaneo.neight.site` by default (override via `KANEO_DESKTOP_URL` or `~/.config/kaneo-desktop/url`).
- Silent auto-login reading local `~/.config/kaneo-desktop/auth.json` (`0600`).
- Persists window size/position (`~/.config/kaneo-desktop/window-state-electrobun.json`) and login session cookies.
- Native macOS menu bar (`Edit` clipboard shortcuts, `Reload`, `Back`/`Forward`, `Zoom`, `Toggle DevTools`, `Open in Browser`).
- External links open in the default browser; closing the window keeps the app in the Dock until `Cmd+Q`.

## Build & Install

```bash
cd desktop
bun run build
```
