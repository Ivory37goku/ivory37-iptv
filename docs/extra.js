// Una URL relativa se resuelve respecto de la lista, nunca de la interfaz local.
function parseVodPlaylist(text, base) {
  const recovered = { movies: [], series: [] };
  let meta = null;
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const value = raw.trim();
    if (!value) continue;
    if (/^#EXTINF:/i.test(value)) {
      const attrs = {};
      const header = value.match(/^(?:[^",]|"[^"]*")*/)[0];
      for (const m of header.matchAll(/([\w-]+)="([^"]*)"/g)) attrs[m[1].toLowerCase()] = m[2];
      meta = {attrs, name: value.slice(header.length + 1).trim()};
      continue;
    }
    if (!meta || value.startsWith('#')) continue;
    const entry = meta;
    meta = null;
    let url;
    try { url = new URL(value, base); } catch { continue; }
    if (!['http:', 'https:'].includes(url.protocol)) continue;
    const path = url.pathname;
    const line = url.href;
    const group=entry.attrs['group-title']||'';const routeType=path.match(/\/(movie|series)\//i)?.[1]?.toLowerCase()||'';
    const isSeries=routeType==='series'||/series|serie|temporada|episodio|tv shows/i.test(group);
    const isMovie=routeType==='movie'||/movie|pel[ií]cula|cine|vod|film/i.test(group);
    if(!isMovie&&!isSeries)continue;
    const target=isSeries?'series':'movies',array=recovered[target],i=array.length,name=entry.name||entry.attrs['tvg-name']||(isSeries?'Episodio ':'Película ')+(i+1),tail=path.split('/').pop()||String(i);
    array.push({name,i,group:group||(isSeries?'Series':'Películas'),logo:entry.attrs['tvg-logo']||'',series:false,xid:'m3u-'+target+':'+tail+':'+name,url:line});
  }
  return recovered;
}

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
function channelCache(value){
 return new Promise((resolve,reject)=>{
  const db=indexedDB.open('ivory-channels',1);
  db.onupgradeneeded=()=>db.result.createObjectStore('lists');
  db.onerror=()=>reject(db.error);
  db.onsuccess=()=>{
   const tx=db.result.transaction('lists',value!==undefined?'readwrite':'readonly');
   const store=tx.objectStore('lists');
   const req=value===null?store.delete('last'):value?store.put(value,'last'):store.get('last');
   tx.oncomplete=()=>{db.result.close();resolve(req.result)};
   tx.onabort=()=>reject(tx.error);
  };
 });
}
const origSave = save;
save = function(){const saved=state.lists;state.lists=[];try{origSave()}finally{state.lists=saved}};

// Restaurar la última lista Xtream guardada en Android.
(async function restoreDiskCache(){
  try {
    save();
    if(nativeApp){
      const cachedList=await channelCache();
      if(cachedList&&['items','movies','series'].some(k=>Array.isArray(cachedList[k])&&cachedList[k].length)){
        const hasSavedVOD=(cachedList.movies||[]).length||(cachedList.series||[]).length;
        cachedList.needsRefresh=Number(cachedList.catalogVersion||0)<3&&!hasSavedVOD;
        for(let k=lists.length-1;k>=1;k--)if(lists[k].xt)lists.splice(k,1);
        lists.push(cachedList);state.lists=[cachedList];load(lists.length-1);
      }else if(state.lists.length)load(lists.length-1);
    }
  }catch{}
})();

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

const historyKey = c => c.xid || (!c.url ? key(c) : 'm' + c.i + '-' + c.name);
function remember(){
  list.recent = [historyKey(current), ...(list.recent || []).filter(k => k !== historyKey(current))].slice(0, 12);
  if (!list.xt && list !== demo) save();
  shelf();
}
function shelf(){
  const recent = list.recent || [], target = id('recent'), catalog=modeItems();
  id('shelfTitle').textContent = recent.length ? 'Vistos recientemente' : 'Explorar catálogo';
  id('clear').hidden = !recent.length;
  const items = recent.length ? recent.map(k => catalog.find(c => historyKey(c) === k)).filter(Boolean) : catalog.slice(1, 9);
  target.replaceChildren();
  for (const c of items){
    const btn = document.createElement('button');
    btn.append(tile(c), title(c));
    btn.onclick = () => playItem(c);
    target.append(btn);
  }
  id('shelfTitle').parentElement.hidden = !items.length;
}
id('clear').onclick = () => { list.recent = []; save(); shelf(); };

// Conexión Xtream Codes ultrarrápida (6x en paralelo + apertura inmediata)
id('login').onsubmit = async e => {
  e.preventDefault();
  const issue = id('problem');
  const user = id('user').value.trim(), password = pass.value;
  let base;
  try {
    let rawHost = host.value.trim();
    if (!/^https?:\/\//i.test(rawHost)) rawHost = 'https://' + rawHost;
    base = new URL(rawHost);
    if ((base.protocol !== 'https:' && base.protocol !== 'http:') || base.username || base.password || base.search || base.hash || /\.php/i.test(base.pathname)) throw Error();
  } catch {
    id('hostBox').open = true;
    issue.textContent = 'Escribe el servidor (ej. http://servidor:8080) sin get.php.';
    return;
  }
  if (!user) return;
  const server = base.href.replace(/\/+$/, '');
  const controller = loadingChannels = pending = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120000);
  connect.disabled = true;
  issue.textContent = 'Conectando…';

  async function api(paramsObj){
    const u = new URL(server + '/player_api.php');
    u.search = new URLSearchParams({ username: user, password, ...paramsObj });
    const sig = AbortSignal.any ? AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]) : controller.signal;
    const res = await fetch(u.href, { signal: sig });
    if (res.status === 401 || res.status === 403) throw Error('auth');
    if (!res.ok) throw Error('HTTP ' + res.status);
    const txt = await res.text();
    try { return JSON.parse(txt); } catch { return []; }
  }

  try {
    const [data, rawCats] = await Promise.all([
      api({}),
      api({ action: 'get_live_categories' }).catch(() => [])
    ]);
    const info = data?.user_info;
    if (!info || Number(info.auth) !== 1) throw Error('auth');
    if (info.status && info.status.toLowerCase() !== 'active') throw Error('Cuenta inactiva (' + info.status + ')');

    catalogProblems={};catalogLoading=true;renderHome();
    state.server = server; save();
    for (let k = lists.length - 1; k >= 0; k--) if (lists[k].xt) lists.splice(k, 1);
    lists.push({ name:'Xtream · Catálogo', items:[], movies:[], series:[], xt:true });
    const listIndex = lists.length - 1;
    load(listIndex); pending = null; account.close();

    const cats = Array.isArray(rawCats) ? rawCats : [];
    if(!cats.length)cats.push({category_name:"TV General"});
    let tvItems = [];
    const categoryNames=new Map(cats.filter(c=>c.category_id!=null).map(c=>[String(c.category_id),c.category_name||'TV General']));
    const mapLive=(streams,catName)=>{if(!Array.isArray(streams))return;for(const c of streams){if(/^\d+$/.test(String(c.stream_id)))tvItems.push({name:c.name||c.title||c.stream_name||'Canal '+(tvItems.length+1),i:tvItems.length,group:catName||categoryNames.get(String(c.category_id))||'TV General',logo:c.stream_icon||'',xid:'xt-live:'+server+':'+c.stream_id,hls:false,url:server+'/live/'+encodeURIComponent(user)+'/'+encodeURIComponent(password)+'/'+c.stream_id+'.ts'})}};
    try{const allLive=await api({action:'get_live_streams'});if(Array.isArray(allLive))mapLive(allLive,'')}catch{}
    if(!tvItems.length){
      const sortedCats=[...cats].sort((a,b)=>{const an=String(a.category_name||'').toLowerCase(),bn=String(b.category_name||'').toLowerCase();const aEs=/\b(es|esp|spain|españa|tdt|movistar|laliga|dazn)\b/.test(an)?0:1;const bEs=/\b(es|esp|spain|españa|tdt|movistar|laliga|dazn)\b/.test(bn)?0:1;return aEs-bEs});
      for(let i=0;i<sortedCats.length;i++){if(controller.signal.aborted)throw new DOMException('Aborted','AbortError');const cat=sortedCats[i];id('catalogStatus').textContent=`Cargando TV (${i+1}/${sortedCats.length})…`;try{const streams=await api({action:'get_live_streams',...(cat.category_id==null?{}:{category_id:String(cat.category_id)})});mapLive(streams,cat.category_name)}catch{}}
    }
    lists[listIndex].items=tvItems;if(tvItems.length)delete catalogProblems.live;else catalogProblems.live='No se pudieron leer canales de TV en vivo';if(mode==='live'){current=tvItems[0]||null;render()}updateModeCounts();

    async function collect(categoryAction, streamAction, target, typeLabel, mapItem){
      let rawCategories,categoryIssue='',failures=0;
      try{rawCategories=await api({action:categoryAction})}catch(e){categoryIssue=e.message||'No se pudieron consultar categorías';failures++}
      if(!Array.isArray(rawCategories)&&rawCategories?.error){categoryIssue=String(rawCategories.error);failures++}
      const categoryList=Array.isArray(rawCategories)?rawCategories:[];
      const categoryById=new Map(categoryList.filter(c=>c.category_id!=null).map(c=>[String(c.category_id),c]));
      const entries=[];
      const append=(data,fallbackCat)=>{if(!Array.isArray(data))return;for(const item of data){const cat=categoryById.get(String(item.category_id))||fallbackCat||{};const mapped=mapItem(item,cat,entries.length);if(mapped)entries.push(mapped)}};
      try{const all=await api({action:streamAction});if(Array.isArray(all))append(all,{category_name:typeLabel+' general'});else if(all?.error)failures++}catch{failures++}
      if(!entries.length&&categoryList.length){
        for(const cat of categoryList){if(controller.signal.aborted)throw new DOMException('Aborted','AbortError');try{const data=await api({action:streamAction,...(cat.category_id==null?{}:{category_id:String(cat.category_id)})});if(Array.isArray(data))append(data,cat);else if(data?.error)failures++}catch{failures++}}
      }
      if(entries.length)delete catalogProblems[target];else if(failures)catalogProblems[target]=`Falló ${failures} consulta${failures===1?'':'s'} al cargar ${typeLabel}`;else delete catalogProblems[target];
      lists[listIndex][target]=entries;updateModeCounts();if(mode===target){groups.replaceChildren(new Option('Todas las categorías',''),...[...new Set(entries.map(c=>c.group))].map(g=>new Option(g,g)));current=entries[0]||null;render()}
      return entries.length;
    }
    const userPath=encodeURIComponent(user),passPath=encodeURIComponent(password);
    let movieCount=await collect('get_vod_categories','get_vod_streams','movies','películas',(c,cat,i)=>{
      if(!/^\d+$/.test(String(c.stream_id)))return null;const ext=String(c.container_extension||'mp4').replace(/[^a-z0-9]/gi,'')||'mp4';
      return{name:c.name||c.title||c.stream_name||'Película '+(i+1),i,group:cat.category_name||'Películas',logo:c.stream_icon||'',xid:'xt-vod:'+server+':'+c.stream_id,url:server+'/movie/'+userPath+'/'+passPath+'/'+c.stream_id+'.'+ext};
    });
    let seriesCount=await collect('get_series_categories','get_series','series','series',(c,cat,i)=>{
      if(!/^\d+$/.test(String(c.series_id)))return null;
      return{name:c.name||c.title||c.series_name||'Serie '+(i+1),i,group:cat.category_name||'Series',logo:c.cover||c.cover_big||'',plot:c.plot||'',series:true,seriesId:c.series_id,xid:'xt-series:'+server+':'+c.series_id,url:server+'/series/'+userPath+'/'+passPath+'/'+c.series_id};
    });
    if(!movieCount||!seriesCount){
      catalogFallbackLoading=true;updateModeCounts();
      try{
        id('catalogStatus').textContent='Recuperando películas y series desde la lista Xtream…';
        const playlistURL=new URL(server+'/get.php');playlistURL.search=new URLSearchParams({username:user,password,type:'m3u_plus'});
        const playlistSignal=AbortSignal.any?AbortSignal.any([controller.signal,AbortSignal.timeout(60000)]):controller.signal;
        const response=await fetch(playlistURL.href,{signal:playlistSignal});if(!response.ok)throw Error('HTTP '+response.status);
        const text=await response.text();if(text.length>64*1024*1024)throw Error('playlist too large');
        const recovered = parseVodPlaylist(text, response.url || playlistURL.href);
        if(!movieCount&&recovered.movies.length){lists[listIndex].movies=recovered.movies;movieCount=recovered.movies.length;delete catalogProblems.movies}
        if(!seriesCount&&recovered.series.length){lists[listIndex].series=recovered.series;seriesCount=recovered.series.length;delete catalogProblems.series}
        updateModeCounts();
      }catch(error){if(!controller.signal.aborted){if(!movieCount)catalogProblems.movies='No se pudieron leer películas de la lista Xtream';if(!seriesCount)catalogProblems.series='No se pudieron leer series de la lista Xtream'}}finally{catalogFallbackLoading=false;updateModeCounts()}
    }
    catalogLoading=false;lists[listIndex].catalogVersion=(catalogProblems.movies||catalogProblems.series)?2:3;lists[listIndex].needsRefresh=lists[listIndex].catalogVersion<3&&!movieCount&&!seriesCount;id('catalogStatus').textContent=tvItems.length||movieCount||seriesCount?'Catálogo listo':catalogProblems.movies||catalogProblems.series||'La cuenta no devolvió contenido disponible';updateModeCounts();
    lists[listIndex].name='Xtream · Catálogo';load(listIndex);
    if(nativeApp)await channelCache(lists[listIndex]).catch(()=>{});
  } catch (err) {
    catalogLoading=false;renderHome();
    if (account.open) {
      issue.textContent = err.name === 'AbortError' ? 'Tiempo agotado.' : err.message === 'auth' ? 'Usuario o contraseña incorrectos.' : err.message === 'empty' ? 'La cuenta no tiene TV en vivo.' : (err.message || 'Error al descargar canales.');
    }else id('catalogStatus').textContent=err.name==='AbortError'?'Carga interrumpida':'No se pudo completar el catálogo';
  } finally {
    loadingChannels=null;
    clearTimeout(timer);
    connect.disabled = false;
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
load(lists.length - 1);
