const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronPOS', {
  isElectron: true,
  setWindowProtection: (enabled) => ipcRenderer.send('pos:set-window-protection', Boolean(enabled)),
  confirmWindowAction: (action) => ipcRenderer.send('pos:confirm-window-action', action),
  onWindowActionRequest: (callback) => {
    const listener = (_event, action) => callback(action);
    ipcRenderer.on('pos:request-window-action', listener);
    return () => ipcRenderer.removeListener('pos:request-window-action', listener);
  },
});
