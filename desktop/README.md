# Nook Desktop (Electrobun v2)

Native macOS desktop client for self-hosted **Nook** (powered by Kaneo), built with **Electrobun 2 + Bun + TypeScript**.

## Features
- Frameless macOS `hiddenInset` titlebar with sidebar traffic-light inset and drag regions.
- Connects to `https://kaneo.neight.site` by default (override via `KANEO_DESKTOP_URL` or `~/.config/kaneo-desktop/url`).
- Silent auto-login reading local `~/.config/kaneo-desktop/auth.json` (`0600`).
- Persists window size/position and login session cookies.
- Native macOS menu bar (`Edit`, `Reload`, `Back`/`Forward`, `Zoom`, `Toggle DevTools`, `Open in Browser`).
- External links open in the default browser; closing the window keeps Nook in the Dock until `Cmd+Q`.

## Build & Install

```bash
cd desktop
bun run build
```
