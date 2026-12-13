const { contextBridge, ipcRenderer } = require('electron');

const api = {
  minimize: () => ipcRenderer.send('window:minimize'),
  toggleMaximize: () => ipcRenderer.send('window:toggle-maximize'),
  close: () => ipcRenderer.send('window:close'),
  onChange: (callback) => {
    ipcRenderer.on('window:maximized', (_event, maximized) => callback(maximized));
  }
};

contextBridge.exposeInMainWorld('tachibanaDesktop', api);

// The site draws its own 38px titlebar. We put real window buttons in it,
// and add a matching bar on pages that have no titlebar (such as sign-in).
const ICONS = {
  minimize: 'M1 5.5h10',
  maximize: 'M1.5 1.5h9v9h-9z',
  restore: 'M3.5 1.5h7v7M1.5 3.5h7v7h-7z',
  close: 'M1.5 1.5l9 9M10.5 1.5l-9 9'
};

function makeButton(kind) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `td-btn td-${kind}`;
  button.dataset.kind = kind;

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 12 12');
  svg.setAttribute('width', '12');
  svg.setAttribute('height', '12');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1');
  svg.setAttribute('aria-hidden', 'true');

  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', ICONS[kind]);
  svg.appendChild(path);
  button.appendChild(svg);
  button.title = kind === 'minimize' ? 'Minimize' : kind === 'close' ? 'Close' : 'Maximize';
  button.setAttribute('aria-label', button.title);
  return button;
}

function buildControls() {
  const controls = document.createElement('div');
  controls.id = 'td-controls';
  controls.className = 'td-controls';

  const minimize = makeButton('minimize');
  const maximize = makeButton('maximize');
  const close = makeButton('close');

  minimize.addEventListener('click', () => api.minimize());
  maximize.addEventListener('click', () => api.toggleMaximize());
  close.addEventListener('click', () => api.close());

  controls.append(minimize, maximize, close);

  const setMaximized = (maximized) => {
    maximize.dataset.kind = maximized ? 'restore' : 'maximize';
    maximize.title = maximized ? 'Restore' : 'Maximize';
    maximize.setAttribute('aria-label', maximize.title);
    maximize.querySelector('path').setAttribute('d', maximized ? ICONS.restore : ICONS.maximize);
  };

  api.onChange(setMaximized);
  ipcRenderer.on('window:maximized-state', (_event, maximized) => setMaximized(maximized));

  return controls;
}

function buildFallbackBar(controls) {
  const bar = document.createElement('header');
  bar.id = 'td-bar';

  let brand;
  if (location.hostname === 'tachibana.freebuff.site') {
    brand = document.createElement('img');
    brand.src = '/wordmark.svg';
    brand.alt = 'project tachibana';
    brand.draggable = false;
  } else {
    brand = document.createElement('span');
    brand.textContent = 'project tachibana';
  }
  brand.className = 'td-brand';
  bar.appendChild(brand);

  bar.appendChild(controls);
  document.body.appendChild(bar);
  return bar;
}

// Double-click on empty titlebar space maximizes, as on other desktop apps.
function addDoubleClickToMaximize(bar) {
  bar.addEventListener('dblclick', (event) => {
    if (event.target.closest('button, a, input')) return;
    api.toggleMaximize();
  });
}

function inject() {
  if (!document.body) return;
  const controls = document.getElementById('td-controls') || buildControls();
  const titlebar = document.querySelector('.titlebar');

  if (titlebar) {
    const bar = document.getElementById('td-bar');
    if (bar) bar.remove();
    document.documentElement.classList.remove('td-has-bar');
    if (controls.parentElement !== titlebar) titlebar.appendChild(controls);
    if (!titlebar.dataset.tdDbl) {
      titlebar.dataset.tdDbl = '1';
      addDoubleClickToMaximize(titlebar);
    }
  } else {
    if (!document.getElementById('td-bar')) {
      addDoubleClickToMaximize(buildFallbackBar(controls));
      // Reserve the bar's height so it never covers the page.
      document.documentElement.classList.add('td-has-bar');
    }
  }
}

if (process.platform !== 'darwin') {
  const start = () => {
    inject();
    const observer = new MutationObserver(() => {
      if (inject.pending) return;
      inject.pending = true;
      requestAnimationFrame(() => {
        inject.pending = false;
        inject();
      });
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
}
