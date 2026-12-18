const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('ivoryNative',{openVlc:url=>ipcRenderer.invoke('ivory-vlc',url),keepScreenOn:keep=>ipcRenderer.invoke('ivory-keep-awake',Boolean(keep))});
