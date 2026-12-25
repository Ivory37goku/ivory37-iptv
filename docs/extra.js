const rawFetch=window.fetch.bind(window);
if(nativeApp&&typeof window.IvoryNetwork==='undefined')window.fetch=(resource,init)=>rawFetch(typeof resource==='string'?mediaURL(resource,'api'):resource,init);
else if(location.hostname==='appassets.androidplatform.net')window.fetch=async(resource,init={})=>{
 const url=typeof resource==='string'?resource:resource.url;
 if(!/^https?:\/\//i.test(url))return rawFetch(resource,init);
 if(new URL(url,location.href).origin===location.origin)return rawFetch(resource,init);
 if(init.signal?.aborted)throw new DOMException('Aborted','AbortError');
 let result;
 try{result=JSON.parse(window.IvoryNetwork.fetch(url,current?.ua||state.ua||'',current?.ref||state.ref||'',current?.org||'',state.proxy||''))}
 catch(e){throw new TypeError(e.message||'La aplicación no pudo contactar con el servidor')}
 if(result.error)throw new TypeError(result.error);
 const response=new Response(result.body,{status:result.status,headers:{'Content-Type':result.type}});
 Object.defineProperty(response,'url',{value:result.url||url});
 if(!response.ok)throw new Error('HTTP '+response.status);
 return response;
};
// Petición asíncrona: en Android usa la ruta interna para no bloquear la interfaz.
async function netFetch(url,init={}){
 const response=await(nativeApp?rawFetch(mediaURL(url,'api'),init):fetch(url,init));
 if(!response.ok)throw Error('HTTP '+response.status);
 return response;
}
const timeLimit=(signal,ms)=>AbortSignal.any?AbortSignal.any([...(signal?[signal]:[]),AbortSignal.timeout(ms)]):signal;

/* Catálogos guardados: una entrada por fuente en IndexedDB. */
function catalogStore(kind,action){
 return new Promise((resolve,reject)=>{
  const db=indexedDB.open('ivory-channels',1);
  db.onupgradeneeded=()=>db.result.createObjectStore('lists');
  db.onerror=()=>reject(db.error);
  db.onsuccess=()=>{
   const tx=db.result.transaction('lists',kind),req=action(tx.objectStore('lists'));
   tx.oncomplete=()=>{db.result.close();resolve(req.result)};
   tx.onabort=()=>{db.result.close();reject(tx.error)};
  };
 });
}
const catalogs={
 all:()=>catalogStore('readonly',s=>s.getAll()),
 put:source=>catalogStore('readwrite',s=>s.put(source,source.sid)),
 remove:sid=>catalogStore('readwrite',s=>s.delete(sid)),
 clear:()=>catalogStore('readwrite',s=>s.clear())
};
const remembers=source=>nativeApp||!!source.remember;
const persist=source=>remembers(source)?catalogs.put(source).catch(()=>toast('No hay espacio para guardar el catálogo en este dispositivo.')):Promise.resolve();
const sourceId=(kind,...parts)=>kind+'-'+IvoryCore.hash(parts.join('|'));

// Restaurar las fuentes guardadas. Adapta el catálogo único de las versiones anteriores.
async function restoreSources(){
 let saved=[];
 try{saved=await catalogs.all()}catch{}
 for(const source of saved){
  if(!source||!['items','movies','series'].some(k=>source[k]?.length))continue;
  if(!source.sid){
   const auth=credentials(null,source);
   if(!auth)continue;
   source.sid=sourceId('xt',auth.server,auth.user);source.server=auth.server;
   try{await catalogs.put(source);await catalogs.remove('last')}catch{}
  }
  if(lists.some(l=>l.sid===source.sid))continue;
  if(source.xt)source.needsRefresh=Number(source.catalogVersion||0)<3&&!(source.movies?.length||source.series?.length);
  lists.push(source);
 }
 const last=lists.findIndex(l=>l.sid&&l.sid===state.lastSource);
 load(last>0?last:lists.length-1);
}
async function removeSource(source){
 if(list===source)loadingChannels?.abort();
 const index=lists.indexOf(source);
 if(index>0)lists.splice(index,1);
 await catalogs.remove(source.sid).catch(()=>{});
 if(!lists.some(l=>l.xt))delete state.server;
 save();
 load(list===source?lists.length-1:Math.max(0,lists.indexOf(list)));
}
const origLoad=load;
load=function(i){if(lists[i]?.sid&&state.lastSource!==lists[i].sid){state.lastSource=lists[i].sid;save()}origLoad(i)};

// Registrar inmediatamente Xtream Codes
const account = id('account'), pass = id('pass'), host = id('host'), connect = id('connect');
let pending, loadingChannels;
function reveal(show){
  pass.type = show ? 'text' : 'password';
  id('reveal').innerHTML = icons[show ? 'eye-off' : 'eye'];
  id('reveal').title = show ? 'Ocultar contraseña' : 'Mostrar contraseña';
}
id('reveal').onclick = () => reveal(pass.type === 'password');
id('xtream').onclick = () => {
  host.value = state.server || '';
  id('hostBox').open = !host.value;
  id('serverLabel').textContent = host.value || 'Servidor del proveedor';
  id('problem').textContent = '';
  reveal(false);
  account.showModal();
  (host.value ? id('user') : host).focus();
};
account.onclose = () => { pending?.abort(); id('login').reset(); pass.value = ''; };

function parseServer(raw){
  let text=raw.trim();
  if(!/^https?:\/\//i.test(text))text='https://'+text;
  const base=new URL(text);
  if(base.username||base.password||base.search||base.hash||/\.php/i.test(base.pathname))throw Error('Servidor no válido');
  return base.href.replace(/\/+$/,'');
}
const extensionOf=value=>String(value||'mp4').replace(/[^a-z0-9]/gi,'')||'mp4';
const numeric=value=>/^\d+$/.test(String(value));
// Datos opcionales que usan los filtros, la ficha y las recomendaciones.
function details(c){
  const out={},rating=Number(c.rating||(c.rating_5based?c.rating_5based*2:0)),added=Number(c.added||c.last_modified||0);
  const year=String(c.year||c.releaseDate||c.release_date||c.name||'').match(/\b(?:19|20)\d\d\b/)?.[0];
  if(rating>0)out.rating=Math.min(10,rating);
  if(added>0)out.added=added;
  if(year)out.year=+year;
  if(c.genre)out.genre=String(c.genre);
  return out;
}

/* Descarga el catálogo de una cuenta. «parts» recibe cada sección terminada. */
async function fetchXtream({server,user,password},{signal,request=fetch,onAccount=()=>{},onPart=()=>{},onStatus=()=>{}}){
  async function api(params){
    const u=new URL(server+'/player_api.php');
    u.search=new URLSearchParams({username:user,password,...params});
    const res=await request(u.href,{signal:timeLimit(signal,params.action?.includes('categories')||!params.action?15000:60000)});
    if(res.status===401||res.status===403)throw Error('auth');
    if(!res.ok)throw Error('HTTP '+res.status);
    const text=await res.text();
    try{return JSON.parse(text)}catch{return []}
  }
  const stop=()=>{if(signal?.aborted)throw new DOMException('Aborted','AbortError')};
  const data=await api({}).catch(e=>{throw /HTTP 40[13]/.test(e.message)?Error('auth'):e}),info=data?.user_info;
  if(!info||Number(info.auth)!==1)throw Error('auth');
  if(info.status&&info.status.toLowerCase()!=='active')throw Error('Cuenta inactiva ('+info.status+')');
  onAccount({status:info.status||'Active',expires:Number(info.exp_date||0)*1000,max:Number(info.max_connections||0),active:Number(info.active_cons||0),timezone:data.server_info?.timezone||''});

  const problems={},userPath=encodeURIComponent(user),passPath=encodeURIComponent(password);
  async function collect(kind,categoryAction,streamAction,label,fallback,mapItem){
    let categories=[],failures=0;
    try{const raw=await api({action:categoryAction});if(Array.isArray(raw))categories=raw;else if(raw?.error)failures++}catch{stop();failures++}
    const byId=new Map(categories.filter(c=>c.category_id!=null).map(c=>[String(c.category_id),c])),entries=[];
    const append=(rows,cat)=>{for(const row of rows){const item=mapItem(row,(byId.get(String(row.category_id))||cat)?.category_name||fallback,entries.length);if(item)entries.push(item)}};
    try{const all=await api({action:streamAction});if(Array.isArray(all))append(all);else if(all?.error)failures++}catch{stop();failures++}
    if(!entries.length){
      // Algunos proveedores solo responden por categoría. Las españolas van primero.
      const spanish=c=>/\b(es|esp|spain|españa|tdt|movistar|laliga|dazn)\b/i.test(c.category_name||'')?0:1;
      const queue=categories.length?[...categories].sort((a,b)=>spanish(a)-spanish(b)):[];
      for(let i=0;i<queue.length;i++){
        stop();onStatus(`Cargando ${label} (${i+1}/${queue.length})…`);
        try{const rows=await api({action:streamAction,...(queue[i].category_id==null?{}:{category_id:String(queue[i].category_id)})});if(Array.isArray(rows))append(rows,queue[i]);else if(rows?.error)failures++}catch{stop();failures++}
      }
    }
    if(!entries.length&&failures)problems[kind]='No se pudieron leer '+label;
    onPart(kind,entries);
    return entries.length;
  }
  const live=await collect('live','get_live_categories','get_live_streams','canales','TV General',(c,group,i)=>!numeric(c.stream_id)?null:{
    name:c.name||c.title||c.stream_name||'Canal '+(i+1),i,group,logo:c.stream_icon||'',xid:'xt-live:'+server+':'+c.stream_id,hls:false,
    ...(Number(c.tv_archive)===1?{archive:Number(c.tv_archive_duration)||7}:{}),...(c.epg_channel_id?{tvg:c.epg_channel_id}:{}),
    url:`${server}/live/${userPath}/${passPath}/${c.stream_id}.ts`});
  let movies=await collect('movies','get_vod_categories','get_vod_streams','películas','Películas',(c,group,i)=>!numeric(c.stream_id)?null:{
    name:c.name||c.title||c.stream_name||'Película '+(i+1),i,group,logo:c.stream_icon||'',xid:'xt-vod:'+server+':'+c.stream_id,...details(c),
    url:`${server}/movie/${userPath}/${passPath}/${c.stream_id}.${extensionOf(c.container_extension)}`});
  let series=await collect('series','get_series_categories','get_series','series','Series',(c,group,i)=>!numeric(c.series_id)?null:{
    name:c.name||c.title||c.series_name||'Serie '+(i+1),i,group,logo:c.cover||c.cover_big||'',plot:c.plot||'',series:true,seriesId:c.series_id,xid:'xt-series:'+server+':'+c.series_id,...details(c),
    url:`${server}/series/${userPath}/${passPath}/${c.series_id}`});
  if(!movies||!series){
    onStatus('Recuperando películas y series desde la lista Xtream…');
    try{
      const u=new URL(server+'/get.php');u.search=new URLSearchParams({username:user,password,type:'m3u_plus'});
      const response=await request(u.href,{signal:timeLimit(signal,60000)});
      if(!response.ok)throw Error('HTTP '+response.status);
      const text=await response.text();
      if(text.length>64*1024*1024)throw Error('Lista demasiado grande');
      const found=IvoryCore.parseM3U(text);
      if(!movies&&found.movies.length){movies=found.movies.length;delete problems.movies;onPart('movies',found.movies)}
      if(!series&&found.series.length){series=found.series.length;delete problems.series;onPart('series',found.series)}
    }catch{stop()}
  }
  return{live,movies,series,problems};
}

// Al actualizar, una sección que falla o llega vacía conserva su último contenido.
function applyPart(source,kind,entries,{keep}){
  if(!entries.length&&keep)return;
  source[kind==='live'?'items':kind]=entries;
  if(list!==source)return;
  if(mode===kind&&!playbackWanted&&!playing&&!nativePlaybackActive&&!keep){fillGroups(modeItems());choose(modeItems()[0]||null,false)}
  else render();
  updateModeCounts();
}
const refreshing=new Map();
function refreshSource(source,{silent=false}={}){
  if(!refreshing.has(source.sid))refreshing.set(source.sid,doRefresh(source,silent).finally(()=>refreshing.delete(source.sid)));
  return refreshing.get(source.sid);
}
async function doRefresh(source,silent){
  // En segundo plano se usa la petición asíncrona para que Android siga respondiendo.
  if(source.xt){
    const auth=credentials(null,source);
    if(!auth)throw Error('Vuelve a conectar la cuenta Xtream Codes');
    const result=await fetchXtream(auth,{request:silent?netFetch:fetch,onAccount:a=>{source.account=a},onPart:(kind,entries)=>applyPart(source,kind,entries,{keep:true})});
    if(result.live+result.movies+result.series===0)throw Error('El proveedor no devolvió contenido');
    if(!Object.keys(result.problems).length){source.catalogVersion=3;source.needsRefresh=false}
  }else{
    if(!source.m3uUrl)throw Error('Esta lista viene de un archivo. Vuelve a añadirla para actualizarla');
    const parsed=IvoryCore.parseM3U(await(await(silent?netFetch:fetch)(source.m3uUrl)).text(),source.kinds);
    if(!parsed.items.length&&!parsed.movies.length&&!parsed.series.length)throw Error('La lista no contiene enlaces válidos');
    source.epgUrl=parsed.epgUrl||source.epgUrl;
    for(const kind of ['live','movies','series'])applyPart(source,kind,parsed[kind==='live'?'items':kind],{keep:false});
  }
  source.updatedAt=Date.now();
  if(lists.includes(source))await persist(source);
}

async function connectXtream(auth,{name='',remember=false,signal,onReady=()=>{}}={}){
  const sid=sourceId('xt',auth.server,auth.user);
  let source=lists.find(l=>l.sid===sid),account,ready=false;
  const keep=!!source;
  const open=()=>{
    ready=true;
    if(!source){source={sid,name:name||'Xtream · '+new URL(auth.server).hostname,items:[],movies:[],series:[],xt:true};lists.push(source)}
    source.server=auth.server;source.account=account;
    if(remember)source.remember=true;
    catalogProblems={};catalogLoading=true;state.server=auth.server;save();
    load(lists.indexOf(source));onReady();
  };
  try{
    const result=await fetchXtream(auth,{signal,onAccount:a=>{account=a;open()},onPart:(kind,entries)=>applyPart(source,kind,entries,{keep}),onStatus:text=>{id('catalogStatus').textContent=text}});
    catalogProblems=result.problems;
    const broken=result.problems.movies||result.problems.series;
    source.catalogVersion=broken?2:3;source.needsRefresh=!!broken&&!source.movies.length&&!source.series.length;source.updatedAt=Date.now();
    if(!lists.includes(source))return source;
    await persist(source);
    return source;
  }finally{
    if(ready){catalogLoading=false;catalogFallbackLoading=false;updateModeCounts();id('catalogStatus').textContent=''}
  }
}
async function addM3U({name,url='',text='',remember=false}){
  const sid=sourceId('m3u',url||name),old=lists.find(l=>l.sid===sid);
  if(url){const response=await fetch(url,{signal:timeLimit(null,90000)});if(!response.ok)throw Error('HTTP '+response.status);text=await response.text()}
  const parsed=IvoryCore.parseM3U(text,old?.kinds);
  if(!parsed.items.length&&!parsed.movies.length&&!parsed.series.length)throw Error('La lista no contiene enlaces válidos');
  const source=Object.assign(old||{sid,m3u:true},{name,m3uUrl:url,remember,updatedAt:Date.now()},parsed);
  if(!old)lists.push(source);
  catalogProblems={};
  await persist(source);
  load(lists.indexOf(source));
  return source;
}

id('login').onsubmit = async e => {
  e.preventDefault();
  const issue=id('problem'),user=id('user').value.trim(),password=pass.value;
  let server;
  try{server=parseServer(host.value)}catch{
    id('hostBox').open=true;
    issue.textContent='Escribe el servidor (ej. http://servidor:8080) sin get.php.';
    return;
  }
  if(!user)return;
  const controller=loadingChannels=pending=new AbortController();
  const timer=setTimeout(()=>controller.abort(),300000);
  connect.disabled=true;issue.textContent='Conectando…';
  try{
    await connectXtream({server,user,password},{remember:id('remember').checked,signal:controller.signal,onReady:()=>{pending=null;account.close();connect.disabled=false}});
  }catch(err){
    const text=err.name==='AbortError'||err.name==='TimeoutError'?'Tiempo agotado.':err.message==='auth'?'Usuario o contraseña incorrectos.':err.message||'Error al descargar canales.';
    if(account.open)issue.textContent=text;else if(!controller.signal.aborted)toast('No se pudo completar el catálogo. '+text);
  }finally{
    if(loadingChannels===controller)loadingChannels=null;
    clearTimeout(timer);connect.disabled=false;
  }
};

// Ajustes avanzados (Proxy HTTP, User-Agent y Referer) + Reproductor Híbrido (Shaka MPD + MPEG-TS + HLS) + Botón VLC
try {
  const editForm = id('edit'), resetBtn = id('reset');
  if (editForm && resetBtn && !id('proxyInput')){
    const box = document.createElement('div');
    box.style.cssText = 'display:grid;gap:8px;margin-top:4px';
    box.innerHTML = `
      <label style="font-size:13px;color:var(--muted)">Proxy HTTP (si tu ISP bloquea)<input id="proxyInput" placeholder="http://ip:puerto" style="width:100%;margin-top:4px"></label>
      <label style="font-size:13px;color:var(--muted)">User-Agent (opcional)<input id="uaInput" placeholder="Lavf/60.16.100" style="width:100%;margin-top:4px"></label>
      <label style="font-size:13px;color:var(--muted)">Referer global (opcional)<input id="refInput" placeholder="https://ejemplo.com/" style="width:100%;margin-top:4px"></label>
    `;
    editForm.insertBefore(box, resetBtn.previousElementSibling);
    const origSettingsClick = id('settings').onclick;
    id('settings').onclick = () => {
      origSettingsClick();
      id('proxyInput').value = state.proxy || '';
      id('uaInput').value = state.ua || '';
      id('refInput').value = state.ref || '';
    };
    const origEditSubmit = editForm.onsubmit;
    editForm.onsubmit = async e => {
      state.proxy = id('proxyInput').value.trim();
      state.ua = id('uaInput').value.trim();
      state.ref = id('refInput').value.trim();
      await origEditSubmit(e);
    };
  }

} catch (e) { console.error(e); }

let promptInstall;
window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); promptInstall = event; });
id('install').onclick = async () => { if (promptInstall){ await promptInstall.prompt(); promptInstall = null; } else id('help').showModal(); };
id('catalogInstall').onclick=()=>id('install').click();
if (!nativeApp && 'serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});

