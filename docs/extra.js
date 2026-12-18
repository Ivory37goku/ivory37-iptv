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
        cachedList.needsRefresh=cachedList.catalogVersion!==2&&!hasSavedVOD;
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
    const sortedCats = [...cats].sort((a, b) => {
      const an = String(a.category_name || '').toLowerCase();
      const bn = String(b.category_name || '').toLowerCase();
      const aEs = /\b(es|esp|spain|españa|tdt|movistar|laliga|dazn)\b/.test(an) ? 0 : 1;
      const bEs = /\b(es|esp|spain|españa|tdt|movistar|laliga|dazn)\b/.test(bn) ? 0 : 1;
      return aEs - bEs;
    });

    let tvItems = [];
    const BATCH_SIZE = 6;

    for (let i = 0; i < sortedCats.length; i += BATCH_SIZE) {
      if (controller.signal.aborted) return;
      const batch = sortedCats.slice(i, i + BATCH_SIZE);
      id('catalogStatus').textContent = `Cargando TV (${Math.min(i + BATCH_SIZE, sortedCats.length)}/${sortedCats.length})…`;
      const results = await Promise.all(
        batch.map(cat => api({ action: 'get_live_streams', ...(cat.category_id==null?{}:{category_id:String(cat.category_id)}) }).then(s => ({ cat, s })).catch(() => ({ cat, s: [] })))
      );

      if(controller.signal.aborted)return;
      for (const { cat, s } of results) {
        if (!Array.isArray(s)) continue;
        for (const c of s) {
          if (/^\d+$/.test(String(c.stream_id))) {
            tvItems.push({
              name: c.name || c.title || c.stream_name || 'Canal ' + (tvItems.length + 1),
              i: tvItems.length,
              group: cat.category_name || 'TV General',
              logo: c.stream_icon || '',
              xid: 'xt-live:' + server + ':' + c.stream_id,
              hls: false,
              url: server + '/live/' + encodeURIComponent(user) + '/' + encodeURIComponent(password) + '/' + c.stream_id + '.ts'
            });
          }
        }
      }

      lists[listIndex].items = tvItems;
      if(mode==='live'){current=tvItems[0]||demo.items[0];render()}
      updateModeCounts();
    }

    async function collect(categoryAction, streamAction, target, typeLabel, mapItem){
      let raw,categoryIssue='';
      try{raw=await api({action:categoryAction})}catch(e){categoryIssue=e.message||'No se pudo consultar las categorías'}
      if(!Array.isArray(raw)&&raw?.error)categoryIssue=String(raw.error);
      let categoryList=Array.isArray(raw)?raw:[];
      if(!categoryList.length)categoryList=[{category_name:typeLabel+' general'}];
      let entries=[],failures=categoryIssue?1:0;
      for(let i=0;i<categoryList.length;i+=BATCH_SIZE){
        if(controller.signal.aborted)throw new DOMException('Aborted','AbortError');
        const batch=categoryList.slice(i,i+BATCH_SIZE);id('catalogStatus').textContent=`Cargando ${typeLabel} (${Math.min(i+BATCH_SIZE,categoryList.length)}/${categoryList.length})…`;
        const results=await Promise.all(batch.map(cat=>api({action:streamAction,...(cat.category_id==null?{}:{category_id:String(cat.category_id)})}).then(data=>({cat,data})).catch(error=>({cat,data:[],error}))));
        for(const {cat,data,error} of results){if(error){failures++;continue}if(Array.isArray(data))for(const item of data){const mapped=mapItem(item,cat,entries.length);if(mapped)entries.push(mapped)}else if(data?.error)failures++}
      }
      if(!entries.length){
        try{const all=await api({action:streamAction});if(Array.isArray(all))for(const item of all){const mapped=mapItem(item,{category_name:typeLabel+' general'},entries.length);if(mapped)entries.push(mapped)}else if(all?.error)failures++}catch{failures++}
      }
      if(entries.length)delete catalogProblems[target];else if(failures)catalogProblems[target]=`Falló ${failures} consulta${failures===1?'':'s'} al cargar ${typeLabel}`;else delete catalogProblems[target];
      lists[listIndex][target]=entries;updateModeCounts();if(mode===target){groups.replaceChildren(new Option('Todas las categorías',''),...[...new Set(entries.map(c=>c.group))].map(g=>new Option(g,g)));current=entries[0]||demo.items[0];render()}
      return entries.length;
    }
    const userPath=encodeURIComponent(user),passPath=encodeURIComponent(password);
    const movieCount=await collect('get_vod_categories','get_vod_streams','movies','películas',(c,cat,i)=>{
      if(!/^\d+$/.test(String(c.stream_id)))return null;const ext=String(c.container_extension||'mp4').replace(/[^a-z0-9]/gi,'')||'mp4';
      return{name:c.name||c.title||c.stream_name||'Película '+(i+1),i,group:cat.category_name||'Películas',logo:c.stream_icon||'',xid:'xt-vod:'+server+':'+c.stream_id,url:server+'/movie/'+userPath+'/'+passPath+'/'+c.stream_id+'.'+ext};
    });
    const seriesCount=await collect('get_series_categories','get_series','series','series',(c,cat,i)=>{
      if(!/^\d+$/.test(String(c.series_id)))return null;
      return{name:c.name||c.title||c.series_name||'Serie '+(i+1),i,group:cat.category_name||'Series',logo:c.cover||c.cover_big||'',plot:c.plot||'',series:true,seriesId:c.series_id,xid:'xt-series:'+server+':'+c.series_id,url:server+'/series/'+userPath+'/'+passPath+'/'+c.series_id};
    });
    catalogLoading=false;lists[listIndex].catalogVersion=2;lists[listIndex].needsRefresh=false;id('catalogStatus').textContent=tvItems.length||movieCount||seriesCount?'Catálogo listo':'La cuenta no devolvió contenido disponible';updateModeCounts();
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
