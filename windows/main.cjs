'use strict';

const { app, globalShortcut, BrowserWindow, Menu, Tray, dialog, ipcMain, nativeImage, powerMonitor, protocol, screen, session } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { Feed } = require('./feed.cjs');
const { windowLocator } = require('./win32.cjs');

const APP_ID = 'com.codexcrew.desktop';
const ENTRY = 'crew://app/index.html';
const PARTITION = 'crew';
const DEMO = process.argv.includes('--demo');
const MAX_SETTINGS = 500_000;
const MAX_PHOTO = 32 * 1024 * 1024;
const FILES = new Map([
  ['index.html', 'text/html; charset=utf-8'], ['style.css', 'text/css; charset=utf-8'],
  ...['art.js', 'office.js', 'demo.js', 'motion.js', 'scene.js', 'app.js']
    .map((file) => [file, 'text/javascript; charset=utf-8']),
]);
const MODES = new Set(['attached', 'floating', 'compact', 'office', 'minimal']);
const FLOATING = new Set(['floating', 'office']);
const OUTBOUND = new Set(['boot', 'snapshot', 'pointer', 'preset', 'command', 'refresh', 'visible']);
const PNG_MAGIC = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

protocol.registerSchemesAsPrivileged([{ scheme: 'crew', privileges: { standard: true, secure: true } }]);
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-component-update');

let win, tray, feed, files, locate, tick, tracking;
let ready = false, hidden = false, panel = false, ignore = true, quitting = false;
let mode = 'attached', lift = 145, hits = [], drag, lastPointer, pendingCommand;
let options = '{}', pinned, savedFile, spool = Promise.resolve(), dialogOpen = false;

function finite(value, fallback, min, max) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
}

function object(value) {
  return value && typeof value === 'object' && !Array.isArray(value);
}

async function readLimited(file, limit) {
  const stat = await fs.lstat(file);
  if (!stat.isFile() || stat.size > limit) return;
  const handle = await fs.open(file, 'r');
  try {
    const info = await handle.stat();
    if (!info.isFile() || info.size > limit) return;
    const buffer = Buffer.alloc(info.size + 1);
    let offset = 0;
    while (offset < buffer.length) {
      const { bytesRead } = await handle.read(buffer, offset, buffer.length - offset, offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    if (offset <= limit && offset <= info.size) return buffer.subarray(0, offset);
  } finally {
    await handle.close();
  }
}

function persist() {
  const body = JSON.stringify({ options, pinned });
  spool = spool.then(async () => {
    const next = savedFile + '.next-' + process.pid;
    try {
      await fs.writeFile(next, body, { flag: 'wx' });
      await fs.rename(next, savedFile);
    } catch { await fs.unlink(next).catch(() => {}); }
  });
}

function push(method, ...values) {
  if (!ready || !OUTBOUND.has(method) || win.isDestroyed()) return;
  const encoded = JSON.stringify(values);
  win.webContents.executeJavaScript('window.Crew.' + method + '(...' + encoded + ')').catch(() => {});
}

function setIgnored(next) {
  if (ignore === next) return;
  ignore = next;
  win.setIgnoreMouseEvents(next);
}

function pointer() {
  if (hidden || !ready || dialogOpen) return;
  const cursor = screen.getCursorScreenPoint();
  const bounds = win.getContentBounds();
  const x = cursor.x - bounds.x;
  const y = cursor.y - bounds.y;
  const inside = x >= 0 && y >= 0 && x < bounds.width && y < bounds.height;
  const hit = inside && hits.some(([left, top, width, height]) =>
    x >= left && y >= top && x < left + width && y < top + height);
  setIgnored(!drag && !hit);
  if (lastPointer?.x === x && lastPointer.y === y) return;
  if (inside || lastPointer?.inside || drag) push('pointer', [x, y]);
  lastPointer = { x, y, inside };
}

function place(x, y, width, height, workArea) {
  const work = workArea ?? screen.getDisplayNearestPoint({ x: Math.round(x + width / 2), y: Math.round(y + height / 2) }).workArea;
  width = Math.min(work.width, width);
  height = Math.min(work.height, height);
  const next = {
    x: finite(x, work.x, work.x, work.x + work.width - width),
    y: finite(y, work.y, work.y, work.y + work.height - height),
    width, height,
  };
  const old = win.getBounds();
  if (old.x !== next.x || old.y !== next.y || old.width !== width || old.height !== height) win.setBounds(next);
  return next;
}

function attached(width, height) {
  let host;
  try {
    const physical = locate();
    if (physical) host = screen.screenToDipRect(null, physical);
  } catch { /* use placement fallback */ }
  const work = (host ? screen.getDisplayMatching(host) : screen.getPrimaryDisplay()).workArea;
  if (host) {
    return place(host.x + (host.width - width) / 2 + Math.min(host.width * 0.12, 110),
      host.y + host.height - lift - height, width, height, work);
  }
  return place(work.x + work.width - width - 24, work.y + work.height - height - 60, width, height, work);
}

function track() {
  if (!ready || hidden || drag || FLOATING.has(mode) || dialogOpen) return;
  const { width, height } = win.getBounds();
  attached(width, height);
}

function layout(message) {
  const previous = mode;
  const wasOpen = panel;
  const before = win.getBounds();
  const width = finite(message.w, 180, 120, 4096);
  const height = finite(message.h, 160, 80, 4096);
  mode = MODES.has(message.mode) ? message.mode : 'attached';
  lift = finite(message.lift, 145, 45, 450);
  panel = message.open === true;
  if (win.isAlwaysOnTop() !== (message.top !== false)) win.setAlwaysOnTop(message.top !== false);
  if (FLOATING.has(mode)) {
    if (mode !== previous && pinned) place(pinned.x, pinned.y, width, height);
    else if (mode !== previous) {
      const { workArea: work } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
      place(work.x + (work.width - width) / 2, work.y + (work.height - height) / 2, width, height, work);
    } else place(before.x + (before.width - width) / 2, before.y + before.height - height, width, height);
  } else attached(width, height);
  win.setFocusable(panel);
  if (!hidden) {
    if (!win.isVisible()) win.showInactive();
    if (panel && !wasOpen) win.focus();
    pointer();
  }
}

function visibility(hide) {
  hidden = hide;
  if (hide) {
    drag = undefined;
    setIgnored(true);
    win.hide();
  } else if (ready) {
    track();
    win.showInactive();
    pointer();
  }
  push('visible', !hide);
}

function connect(on) {
  if (on && !feed) {
    const current = new Feed((rows) => { if (feed === current) push('snapshot', rows); });
    feed = current;
    feed.start();
  } else if (!on && feed) {
    feed.stop();
    feed = undefined;
  }
}

function getPosition() {
  const { x, y } = win.getBounds();
  return { x, y };
}

function command(key) {
  if (key === 'hide') { visibility(!hidden); return; }
  visibility(false);
  if (!ready) { pendingCommand = key; return; }
  if (key === 'center') {
    const { width, height } = win.getBounds();
    const { workArea: work } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const { x, y } = place(work.x + (work.width - width) / 2, work.y + (work.height - height) / 2, width, height, work);
    pinned = { x, y };
    persist();
    push('command', 'float');
    return;
  }
  push('command', key);
}

function refreshTray() {
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Show / Hide', click: () => command('hide') },
    { label: 'Toggle office', click: () => command('office') },
    { label: 'Larger', click: () => command('larger') },
    { label: 'Smaller', click: () => command('smaller') },
    { label: 'Crew inspector', click: () => command('inspect') },
    { label: 'Wardrobe', click: () => command('wardrobe') },
    { label: 'Settings', click: () => command('settings') },
    { label: 'Demo & animation lab', click: () => command('lab') },
    { label: 'Connect live', click: () => command('live') },
    { label: 'Center on this display', click: () => command('center') },
    { type: 'separator' },
    ...(process.platform === 'win32' ? [{ label: 'Launch at login', type: 'checkbox', enabled: app.isPackaged,
      checked: app.isPackaged && app.getLoginItemSettings().openAtLogin,
      click: (item) => { app.setLoginItemSettings({ openAtLogin: item.checked }); refreshTray(); } }] : []),
    { label: 'Quit Codex Crew', click: () => app.quit() },
  ]));
}

async function fileDialog(message) {
  if (dialogOpen || hidden) return;
  const importing = message.op === 'import';
  const photo = message.photo === true;
  const ext = photo ? 'png' : 'json';
  let data;
  if (!importing) {
    const value = message.value;
    if (typeof value !== 'string' || value.length > (photo ? MAX_PHOTO : MAX_SETTINGS)) return;
    if (photo) {
      data = Buffer.from(value, 'base64');
      if (!data.subarray(0, PNG_MAGIC.length).equals(PNG_MAGIC)) return;
    } else {
      try { if (!object(JSON.parse(value))) return; } catch { return; }
      data = Buffer.from(value, 'utf8');
    }
  }
  dialogOpen = true;
  drag = undefined;
  win.setFocusable(true);
  try {
    if (importing) {
      const { canceled, filePaths } = await dialog.showOpenDialog(win, {
        title: 'Import wardrobe preset',
        properties: ['openFile'],
        filters: [{ name: 'Crew preset', extensions: ['json'] }],
      });
      if (!canceled && filePaths.length === 1) {
        const preset = await readLimited(filePaths[0], MAX_SETTINGS);
        if (preset) push('preset', preset.toString('utf8'));
      }
    } else {
      const { canceled, filePath } = await dialog.showSaveDialog(win, {
        title: photo ? 'Save crew photo' : 'Export wardrobe preset',
        defaultPath: 'Crew.' + ext,
        filters: [{ name: photo ? 'PNG image' : 'Crew preset', extensions: [ext] }],
      });
      if (!canceled && filePath) await fs.writeFile(filePath, data);
    }
  } catch {
    await dialog.showMessageBox(win, {
      type: 'error',
      message: importing ? 'Crew could not read this preset.' : 'Crew could not save this file.',
    }).catch(() => {});
  } finally {
    dialogOpen = false;
    if (!win.isDestroyed()) {
      win.setFocusable(panel);
      pointer();
    }
  }
}

function operations(event, message) {
  if (!ready || event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame ||
      event.senderFrame.url !== ENTRY || !object(message)) return;
  switch (message.op) {
    case 'listen': connect(message.on === true); break;
    case 'save':
      if (typeof message.value !== 'string' || Buffer.byteLength(message.value) >= MAX_SETTINGS) break;
      try {
        if (object(JSON.parse(message.value))) { options = message.value; persist(); }
      } catch { /* ignore invalid settings */ }
      break;
    case 'quit': app.quit(); break;
    case 'hide': visibility(true); break;
    case 'layout': layout(message); break;
    case 'hits':
      if (!Array.isArray(message.rects)) break;
      hits = message.rects.slice(0, 100).filter((rect) =>
        Array.isArray(rect) && rect.length === 4 &&
        rect.every((value) => Number.isFinite(value) && Math.abs(value) <= 8192) && rect[2] > 0 && rect[3] > 0);
      pointer();
      break;
    case 'resize':
    case 'grab':
      if (!hidden && !ignore && !drag && !dialogOpen)
        drag = { start: screen.getCursorScreenPoint(), origin: getPosition(), moved: false };
      break;
    case 'move':
      if (drag) {
        const cursor = screen.getCursorScreenPoint();
        const { width, height } = win.getBounds();
        place(drag.origin.x + cursor.x - drag.start.x, drag.origin.y + cursor.y - drag.start.y, width, height);
        pinned = getPosition();
        drag.moved = true;
      }
      break;
    case 'release':
      if (drag?.moved) persist();
      drag = undefined;
      pointer();
      break;
    case 'export':
    case 'import': void fileDialog(message); break;
  }
}

async function create() {
  if (process.platform === 'win32') app.setAppUserModelId(APP_ID);
  const root = app.isPackaged ? path.join(process.resourcesPath, 'crew') : path.resolve(__dirname, '..');
  savedFile = path.join(app.getPath('userData'), 'settings.json');
  try {
    const stored = JSON.parse((await readLimited(savedFile, 2 * MAX_SETTINGS))?.toString('utf8') ?? '{}');
    if (typeof stored?.options === 'string' && object(JSON.parse(stored.options))) options = stored.options;
    if (Number.isFinite(stored?.pinned?.x) && Number.isFinite(stored.pinned.y)) pinned = stored.pinned;
  } catch { /* use defaults when local settings are absent or damaged */ }

  files = new Map();
  for (const [file, type] of FILES) {
    files.set('crew://app/' + file, { type, content: await fs.readFile(path.join(root, 'web', file)) });
  }
  const isolated = session.fromPartition(PARTITION);
  isolated.setPermissionCheckHandler(() => false);
  isolated.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  isolated.webRequest.onBeforeRequest((request, callback) => callback({ cancel: !files.has(request.url) }));
  isolated.protocol.handle('crew', (request) => {
    const resource = files.get(request.url);
    return request.method === 'GET' && resource ?
      new Response(resource.content, { headers: { 'Content-Type': resource.type, 'X-Content-Type-Options': 'nosniff' } }) :
      new Response(null, { status: 404 });
  });
  const icon = nativeImage.createFromPath(path.join(root, 'assets', 'Icon.png'));
  locate = windowLocator();
  win = new BrowserWindow({
    title: 'Codex Crew', width: 180, height: 160, frame: false, transparent: true,
    show: false, skipTaskbar: process.platform !== 'linux', hasShadow: false, alwaysOnTop: true,
    resizable: false, minimizable: false, maximizable: false, fullscreenable: false, focusable: false,
    icon,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      partition: PARTITION,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      devTools: false,
      spellcheck: false,
    },
  });
  win.setIgnoreMouseEvents(true);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => event.preventDefault());
  win.webContents.on('will-frame-navigate', (event) => event.preventDefault());
  win.webContents.on('will-attach-webview', (event) => event.preventDefault());
  win.webContents.on('did-finish-load', () => {
    ready = true;
    push('boot', { saved: options, demo: DEMO });
    if (hidden) push('visible', false);
    if (pendingCommand) { command(pendingCommand); pendingCommand = undefined; }
  });
  win.webContents.on('render-process-gone', () => {
    ready = false;
    panel = false;
    drag = undefined;
    hits = [];
    setIgnored(true);
    connect(false);
    if (!quitting) void win.loadURL(ENTRY).catch(() => {});
  });
  win.on('close', (event) => {
    if (!quitting) { event.preventDefault(); visibility(true); }
  });

  for (const [letter,key] of Object.entries({C:'hide',O:'office',I:'toggleInspector',D:'toggleLab'}))
    globalShortcut.register('Control+Shift+'+letter,()=>command(key));
  ipcMain.on('crew:op', operations);
  if (process.platform === 'linux') win.setVisibleOnAllWorkspaces(true);
  tray = new Tray(icon.resize({ width: 32, height: 32 }));
  tray.setToolTip('Codex Crew');
  tray.on('click', () => command('hide'));
  refreshTray();
  tick = setInterval(pointer, 25);
  tracking = setInterval(track, 250);
  powerMonitor.on('resume', () => { feed?.recover(); track(); push('refresh'); });
  const displayChanged = () => {
    if (FLOATING.has(mode)) {
      const { x, y, width, height } = win.getBounds();
      place(x, y, width, height);
    } else track();
    push('refresh');
  };
  for (const event of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(event, displayChanged);
  await win.loadURL(ENTRY);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (win) command('inspect'); });
  app.on('before-quit', (event) => {
    if (quitting) return;
    event.preventDefault();
    quitting = true;
    clearInterval(tick);
    clearInterval(tracking);
    connect(false);
    void spool.finally(() => app.quit());
  });
  app.whenReady().then(create).catch(() => {
    dialog.showErrorBox('Codex Crew', 'Could not load the local Crew app files.');
    app.quit();
  });
}
