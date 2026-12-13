const { app, BrowserWindow, Menu, shell, session } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const START_URL = 'https://tachibana.freebuff.site/';
const APP_ID = 'site.freebuff.tachibana';
const APP_ORIGIN = new URL(START_URL).origin;
const THEME_COLOR = '#0e0d13';
const isMac = process.platform === 'darwin';

const ICON = path.join(__dirname, 'build', 'icon.png');

const TITLEBAR_CSS = `
  .titlebar {
    -webkit-app-region: drag;
    padding-right: 146px !important;
  }
  .titlebar button,
  .titlebar a,
  .titlebar input,
  .titlebar .menu-root,
  .titlebar [role="button"] {
    -webkit-app-region: no-drag;
  }
  .titlebar img { -webkit-user-drag: none; }
  .td-controls {
    display: flex;
    align-items: stretch;
    height: 100%;
    -webkit-app-region: no-drag;
  }
  .titlebar .td-controls {
    position: absolute;
    top: 0;
    right: 0;
    z-index: 40;
  }
  .td-btn {
    width: 46px;
    height: 100%;
    display: grid;
    place-items: center;
    padding: 0;
    margin: 0;
    border: 0;
    border-radius: 0;
    background: transparent;
    color: #a29fb8;
    cursor: default;
  }
  .td-btn:hover { background: #262433; color: #f1effb; }
  .td-btn:active { background: #322f42; }
  .td-btn.td-close:hover { background: #e81123; color: #ffffff; }
  .td-btn.td-close:active { background: #c50f1f; color: #ffffff; }
  .td-btn svg { display: block; }
  #td-bar {
    position: fixed;
    top: 0;
    right: 0;
    left: 0;
    height: 38px;
    display: flex;
    align-items: center;
    gap: 10px;
    padding-left: 10px;
    background: #0e0d13;
    border-bottom: 1px solid #2a2736;
    z-index: 2147483647;
    -webkit-app-region: drag;
    user-select: none;
  }
  html.td-has-bar body { padding-top: 38px !important; }
  #td-bar .td-brand { -webkit-user-drag: none; }
  #td-bar img.td-brand { height: 16px; width: auto; max-width: 200px; }
  #td-bar span.td-brand {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.01em;
    color: #f1effb;
    white-space: nowrap;
  }
  #td-bar .td-controls { margin-left: auto; }
`;

const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');

function readState() {
  try {
    return JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
  } catch {
    return {};
  }
}

let saveTimer = null;
function saveWindowState(win) {
  if (!win || win.isDestroyed() || win.isMinimized() || win.isFullScreen()) return;
  const bounds = win.getNormalBounds();
  try {
    fs.writeFileSync(stateFile(), JSON.stringify(bounds));
  } catch {
    // Not being able to remember the window size is not worth an error dialog.
  }
}

function rememberWindow(win) {
  const later = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveWindowState(win), 400);
  };
  win.on('resize', later);
  win.on('move', later);
  win.on('close', () => {
    clearTimeout(saveTimer);
    saveWindowState(win);
  });
}

function createWindow() {
  const saved = readState();

  const win = new BrowserWindow({
    width: Number.isFinite(saved.width) ? saved.width : 1280,
    height: Number.isFinite(saved.height) ? saved.height : 820,
    x: Number.isFinite(saved.x) ? saved.x : undefined,
    y: Number.isFinite(saved.y) ? saved.y : undefined,
    minWidth: 720,
    minHeight: 480,
    show: false,
    title: 'Project Tachibana',
    icon: ICON,
    backgroundColor: THEME_COLOR,
    titleBarStyle: isMac ? 'hiddenInset' : 'hidden',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true
    }
  });

  rememberWindow(win);

  win.once('ready-to-show', () => win.show());

  const sendMaximizedState = () => {
    if (!win.isDestroyed()) {
      win.webContents.send('window:maximized-state', win.isMaximized());
    }
  };
  win.on('maximize', sendMaximizedState);
  win.on('unmaximize', sendMaximizedState);

  // Show the page title, but keep the app name visible.
  win.on('page-title-updated', (event) => {
    event.preventDefault();
    const title = win.webContents.getTitle();
    if (!title || title === START_URL) {
      win.setTitle('Project Tachibana');
    } else if (/tachibana/i.test(title)) {
      win.setTitle(title);
    } else {
      win.setTitle(`${title} — Project Tachibana`);
    }
  });

  // Links to other sites go to the user's browser; the app stays on Tachibana.
  win.webContents.setWindowOpenHandler(({ url }) => {
    let target;
    try {
      target = new URL(url);
    } catch {
      return { action: 'deny' };
    }
    if (target.origin === APP_ORIGIN || target.protocol === 'about:') {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 900,
          height: 720,
          icon: ICON,
          backgroundColor: THEME_COLOR,
          titleBarStyle: isMac ? 'hiddenInset' : 'default',
          webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
          }
        }
      };
    }
    if (target.protocol === 'https:' || target.protocol === 'http:') {
      shell.openExternal(target.href);
    }
    return { action: 'deny' };
  });

  // The site can ask for these; everything else is denied.
  const allowed = new Set(['clipboard-read', 'clipboard-sanitized-write', 'notifications']);
  session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) => {
    callback(allowed.has(permission));
  });

  if (!isMac) {
    win.webContents.on('dom-ready', () => {
      win.webContents.insertCSS(TITLEBAR_CSS).catch(() => {});
    });
  }

  // If the app cannot reach the site, offer a retry instead of a blank window.
  let failureShown = false;
  win.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3 || failureShown) return;
    failureShown = true;
    console.warn(`Load failed (${errorCode} ${errorDescription}): ${validatedURL}`);
    win.loadFile(path.join(__dirname, 'offline.html')).catch(() => {});
  });
  win.webContents.on('did-finish-load', () => {
    failureShown = false;
    sendMaximizedState();
  });

  win.loadURL(START_URL);
  return win;
}

function buildMenu() {
  const template = [
    {
      label: 'File',
      submenu: [{ role: 'quit' }]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Window',
      submenu: [{ role: 'minimize' }, { role: 'close' }]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function handleWindowMessages() {
  const { ipcMain } = require('electron');
  const senderWindow = (event) => BrowserWindow.fromWebContents(event.sender);

  ipcMain.on('window:minimize', (event) => {
    const win = senderWindow(event);
    if (win) win.minimize();
  });

  ipcMain.on('window:toggle-maximize', (event) => {
    const win = senderWindow(event);
    if (!win) return;
    if (win.isMaximized()) {
      win.unmaximize();
    } else {
      win.maximize();
    }
    win.webContents.send('window:maximized', win.isMaximized());
  });

  ipcMain.on('window:close', (event) => {
    const win = senderWindow(event);
    if (win) win.close();
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows();
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.setAppUserModelId(APP_ID);

  app.whenReady().then(() => {
    buildMenu();
    handleWindowMessages();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
