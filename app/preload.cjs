const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ivoryNative', {
  fetchText: (url) => ipcRenderer.invoke('ivory-fetch', url),
  openVlc: (url) => ipcRenderer.invoke('ivory-vlc', url),
  proxyBase: 'http://127.0.0.1:37371/p?u='
});
