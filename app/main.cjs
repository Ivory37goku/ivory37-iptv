const {app, BrowserWindow, protocol, session, Menu, powerSaveBlocker} = require('electron');
const fs=require('node:fs/promises');
const path=require('node:path');
const pkg=require('./package.json');
const productName=pkg.build?.productName||pkg.productName||'Ivory37 IPTV';
const appId=pkg.build?.appId||'com.ivory37.iptv';
const root=path.join(__dirname,'ui');
const origin='ivory://app/';
const types={html:'text/html; charset=utf-8',js:'application/javascript',css:'text/css',json:'application/json',png:'image/png',woff2:'font/woff2',otf:'font/otf',webp:'image/webp',wasm:'application/wasm',zip:'application/zip',webmanifest:'application/manifest+json'};
app.setName(productName);
app.setAppUserModelId(appId);
protocol.registerSchemesAsPrivileged([{scheme:'ivory',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true}}]);
let win;let keepAwakeId=null;
require('electron').ipcMain.handle('ivory-keep-awake',(event,keep)=>{if(!win||event.sender!==win.webContents)return false;if(keep&&keepAwakeId===null)keepAwakeId=powerSaveBlocker.start('prevent-display-sleep');else if(!keep&&keepAwakeId!==null){powerSaveBlocker.stop(keepAwakeId);keepAwakeId=null}return true});
if(!app.requestSingleInstanceLock())app.quit();
else {
 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.show();win.focus()}});
 app.whenReady().then(async()=>{
  protocol.handle('ivory', async request=>{
   const url=new URL(request.url);
   if(url.pathname==='/p'||url.pathname==='/api'){
    try{return await stream(url,request)}catch{return new Response('Fuente no disponible',{status:502})}
   }
   const name=url.pathname.slice(1)||'index.html';
   if(url.host!=='app'||!/^(?:[a-zA-Z0-9][a-zA-Z0-9._-]*|characters\/(?:goku|vegeta|gohan)\.webp)$/.test(name))return new Response(null,{status:404});
   try{
    const content=await fs.readFile(path.join(root,name));
    return new Response(content,{headers:{'Content-Type':types[name.split('.').pop()]||'application/octet-stream'}});
   }catch{return new Response(null,{status:404})}
  });
  Menu.setApplicationMenu(null);
  session.defaultSession.setPermissionRequestHandler((wc,permission,done)=>done(permission==='fullscreen'&&wc.getURL().startsWith(origin)));
  win=new BrowserWindow({width:1250,height:840,minWidth:380,minHeight:520,backgroundColor:'#091019',icon:path.join(root,'512.png'),title:productName,webPreferences:{preload:path.join(__dirname,"preload.cjs"),nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true}});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',e=>e.preventDefault());
  win.webContents.on('will-redirect',e=>e.preventDefault());
  await win.loadURL(origin+'index.html');
  if(!app.isPackaged&&process.env.IVORY_TEST)require('./smoke.cjs')(win);
 });
 app.on('window-all-closed',()=>app.quit());
}

const {ipcMain}=require('electron');
const {spawn}=require('node:child_process');
const fsSync=require('node:fs');
const http=require('node:http'), https=require('node:https');
const {Readable}=require('node:stream');
function buildRequestHeaders(custom = {}) {
  const headers = {
    'User-Agent': custom.ua || 'Dalvik/2.1.0 (Linux; U; Android 13; Pixel 7 Build/TQ3A.230901.001)',
    'Accept': '*/*',
    'Accept-Encoding': 'gzip, deflate',
    'Connection': 'keep-alive'
  };
  if (custom.ref) headers['Referer'] = custom.ref;
  if (custom.org) headers['Origin'] = custom.org;
  return headers;
}

ipcMain.handle('ivory-vlc', async (_event, streamUrl) => {
  if(!/^https?:\/\//i.test(streamUrl))return {ok:false};
  const cleanUrl=new URL(streamUrl).href;
  const vlcPaths = process.platform==='linux'?['/usr/bin/vlc','/snap/bin/vlc']:[
    'C:\\Program Files\\VideoLAN\\VLC\\vlc.exe',
    'C:\\Program Files (x86)\\VideoLAN\\VLC\\vlc.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'VideoLAN', 'VLC', 'vlc.exe')
  ];
  const found = vlcPaths.find(p => p && fsSync.existsSync(p));
  if (found) {
    spawn(found, [cleanUrl], { detached: true, stdio: 'ignore' }).unref();
    return { ok: true };
  }

  return { ok: false };
});


// Descarga con el gestor de Chromium: pregunta dónde guardar y sigue en segundo plano.
const downloadNames=new Map();
ipcMain.handle('ivory-download',(event,url,name,options={})=>{
 if(!win||event.sender!==win.webContents||!/^https?:\/\//i.test(url))return {ok:false};
 const ses=win.webContents.session,target=new URL(url).href,headers={};
 if(options.ua)headers['User-Agent']=String(options.ua);
 if(options.ref)headers.Referer=String(options.ref);
 downloadNames.set(target,String(name).replace(/[<>:"/\\|?*\x00-\x1f]/g,' ').slice(0,150).trim()||'video.mp4');
 if(!ses.listenerCount('will-download'))ses.on('will-download',(_e,item)=>{
  const first=item.getURLChain()[0]||item.getURL(),file=downloadNames.get(first);
  if(!file)return;
  downloadNames.delete(first);
  item.setSaveDialogOptions({defaultPath:path.join(app.getPath('downloads'),file)});
  const bar=()=>{if(win&&!win.isDestroyed())win.setProgressBar(item.getTotalBytes()>0?item.getReceivedBytes()/item.getTotalBytes():2)};
  item.on('updated',bar);
  item.once('done',()=>{if(win&&!win.isDestroyed())win.setProgressBar(-1)});
 });
 ses.downloadURL(target,{headers});
 return {ok:true};
});

async function stream(url,request){
 const opts=Object.fromEntries(url.searchParams);
 const headers=buildRequestHeaders(opts);
 headers['Accept-Encoding']='identity';
 if(request.headers.has('range'))headers.Range=request.headers.get('range');
 let target=new URL(opts.u);
 for(let i=0;i<9;i++){
  if(!['http:','https:'].includes(target.protocol))throw Error();
  const proxy=opts.px && target.protocol==='http:'?new URL(opts.px):null;
  const client=target.protocol==='https:'?https:http;
  const res=await new Promise((resolve,reject)=>{
   const req=client.get(proxy||target,proxy?{path:target.href,headers:{...headers,Host:target.host}}:{headers},resolve);
   req.on('error',reject);
  });
  if(res.statusCode>=300&&res.statusCode<400&&res.headers.location){
   res.destroy(); target=new URL(res.headers.location,target);continue;
  }
  const type=res.headers['content-type']||'application/octet-stream';
  const out={'Content-Type':type};
  for(const h of ['content-range','accept-ranges','content-length'])if(res.headers[h])out[h]=res.headers[h];
  if(url.pathname==='/p'&&(/mpegurl/i.test(type)||/\.m3u8$/i.test(target.pathname))){
   let text='';res.setEncoding('utf8');
   for await(const part of res)text+=part;
   const link=ref=>{const u=new URL(url);u.searchParams.set('u',new URL(ref,target).href);return u.href};
   const body=text.split(/\r?\n/).map(l=>l.startsWith('#')?l.replace(/URI="([^"]+)"/g,(_,r)=>'URI="'+link(r)+'"'):l.trim()?link(l.trim()):l).join('\n');
   return new Response(body,{status:res.statusCode,headers:{'Content-Type':'application/vnd.apple.mpegurl'}});
  }
  return new Response(Readable.toWeb(res),{status:res.statusCode,headers:out});
 }
 throw Error('Demasiadas redirecciones');
}
