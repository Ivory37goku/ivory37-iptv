const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('ivoryNative',{openVlc:url=>ipcRenderer.invoke('ivory-vlc',url),download:(url,name,options)=>ipcRenderer.invoke('ivory-download',url,name,options),keepScreenOn:keep=>ipcRenderer.invoke('ivory-keep-awake',Boolean(keep))});
