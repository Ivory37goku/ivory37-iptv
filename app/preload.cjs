const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('ivoryNative',{openVlc:url=>ipcRenderer.invoke('ivory-vlc',url)});
