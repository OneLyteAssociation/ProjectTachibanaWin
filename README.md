# Project Tachibana — Desktop

A desktop app for [Project Tachibana](https://tachibana.freebuff.site/), the shared workspace for writing code together. It shows the site in its own window and adds window controls that match the app's look.

## What it does

- Opens Project Tachibana in a sandboxed window. The page has no access to Node or the file system.
- Uses the site's own 38px titlebar as the window titlebar: wordmark on the left, minimize, maximize and close on the right. Drag the bar to move the window, double-click it to maximize.
- Adds a matching bar on pages without that titlebar, such as the landing page, sign-in and the Freebuff sign-in step.
- Remembers window size and position between starts.
- Runs one copy at a time. A second start focuses the open window.
- Sends links to other sites to your normal browser. Same-site popups open in a small app window.
- Shows a dark "not reachable" page with **Try again** when the site cannot load.
- Hides the menu bar. Press `Alt` to show File, Edit, View and Window.

Sign-in uses your Freebuff account. The app receives your name and email from the site. It never sees your password.

## Run from source

You need [Bun](https://bun.sh/) on Windows, macOS or Linux.

```bash
bun install
bun start
```

## Build the Windows installer

```bash
bun run dist
```

This writes `dist/Project-Tachibana-Setup-0.1.0.exe` (64-bit, about 87 MB). The setup lets the user pick the install folder and makes desktop and Start menu shortcuts.

To build the unpacked app only:

```bash
bun run pack
```

The installer is not code signed. Windows SmartScreen will warn on first run.

## Files

| Path | Purpose |
| --- | --- |
| `main.js` | Window, menu, links, permissions and window-state code |
| `preload.js` | Window buttons, drag region and titlebar placement |
| `offline.html` | Page shown when the site cannot load |
| `build/icon.png`, `build/icon.ico` | App icon, made from the site's `favicon.svg` |
| `package.json` | Scripts and the electron-builder setup |

## Notes

- The online app is the source of truth. This project holds no copy of it, so changes to the site show up in the app at once.
- The titlebar buttons find the site's `.titlebar` element. If the site changes that markup, the buttons move to the fallback bar. The rest of the app still works.
- The icon keeps the site's white rounded square. On a dark taskbar it stands out on purpose.
