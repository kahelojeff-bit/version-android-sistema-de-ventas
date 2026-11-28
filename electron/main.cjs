const { app, BrowserWindow, Menu, shell, ipcMain } = require('electron');
const path = require('path');

let mainWindow = null;
let windowProtectionEnabled = false;
let allowClose = false;
let allowMinimize = false;

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

ipcMain.on('pos:set-window-protection', (_event, enabled) => {
  windowProtectionEnabled = Boolean(enabled);
});

ipcMain.on('pos:confirm-window-action', (_event, action) => {
  if (!mainWindow || mainWindow.isDestroyed()) return;

  if (action === 'close') {
    allowClose = true;
    mainWindow.close();
  } else if (action === 'minimize') {
    allowMinimize = true;
    mainWindow.minimize();
    setTimeout(() => {
      allowMinimize = false;
    }, 500);
  } else if (action === 'maximize') {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

function createWindow() {
  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    width: 1366,
    height: 820,
    minWidth: 1024,
    minHeight: 680,
    title: 'Pixel Bazaar POS',
    backgroundColor: '#0F1115',
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });

  mainWindow.maximize();
  mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));

  mainWindow.webContents.on('did-finish-load', () => {
    allowClose = false;
    allowMinimize = false;
  });

  mainWindow.on('close', (e) => {
    if (!allowClose && windowProtectionEnabled && mainWindow && !mainWindow.isDestroyed()) {
      e.preventDefault();
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
      mainWindow.webContents.send('pos:request-window-action', 'close');
    }
  });

  mainWindow.on('minimize', (e) => {
    if (!allowMinimize && windowProtectionEnabled && mainWindow && !mainWindow.isDestroyed()) {
      e.preventDefault();
      mainWindow.webContents.send('pos:request-window-action', 'minimize');
      setImmediate(() => {
        if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isMinimized()) {
          mainWindow.restore();
        }
      });
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
