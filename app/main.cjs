const {app, BrowserWindow, protocol, session, Menu} = require('electron');
const fs=require('node:fs/promises');
const path=require('node:path');
const pkg=require('./package.json');
const root=path.join(__dirname,'ui');
const origin='ivory://app/';
const types={html:'text/html; charset=utf-8',js:'application/javascript',css:'text/css',json:'application/json',png:'image/png',woff2:'font/woff2',otf:'font/otf',wasm:'application/wasm',zip:'application/zip',webmanifest:'application/manifest+json'};
app.setName(pkg.build.productName);
app.setAppUserModelId(pkg.build.appId);
protocol.registerSchemesAsPrivileged([{scheme:'ivory',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true}}]);
let win;
if(!app.requestSingleInstanceLock())app.quit();
else {
 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.show();win.focus()}});
 app.whenReady().then(async()=>{
  protocol.handle('ivory', async request=>{
   const url=new URL(request.url);
   const name=url.pathname.slice(1)||'index.html';
   if(url.host!=='app'||!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(name))return new Response(null,{status:404});
   try{
    const content=await fs.readFile(path.join(root,name));
    return new Response(content,{headers:{'Content-Type':types[name.split('.').pop()]||'application/octet-stream'}});
   }catch{return new Response(null,{status:404})}
  });
  Menu.setApplicationMenu(null);
  session.defaultSession.setPermissionRequestHandler((wc,permission,done)=>done(permission==='fullscreen'&&wc.getURL().startsWith(origin)));
  win=new BrowserWindow({width:1250,height:840,minWidth:380,minHeight:520,backgroundColor:'#091019',icon:path.join(root,'512.png'),title:pkg.build.productName,webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true}});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',e=>e.preventDefault());
  win.webContents.on('will-redirect',e=>e.preventDefault());
  await win.loadURL(origin+'index.html');
  if(!app.isPackaged&&process.env.IVORY_TEST)require('./smoke.cjs')(win);
 });
 app.on('window-all-closed',()=>app.quit());
}
