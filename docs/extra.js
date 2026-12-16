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
function saveM3UList(value){
 return new Promise((resolve,reject)=>{
  const dbreq=indexedDB.open('ivory-channels',1);
  dbreq.onupgradeneeded=()=>dbreq.result.createObjectStore('lists');
  dbreq.onerror=()=>reject(dbreq.error);
  dbreq.onsuccess=()=>{const db=dbreq.result,tx=db.transaction('lists','readwrite');tx.objectStore('lists').put(value,'m3u:'+value.id);tx.oncomplete=()=>{db.close();resolve()};tx.onabort=()=>{db.close();reject(tx.error)}};
 });
}
function removeM3UList(id){
 return new Promise((resolve,reject)=>{
  const dbreq=indexedDB.open('ivory-channels',1);
  dbreq.onupgradeneeded=()=>dbreq.result.createObjectStore('lists');
  dbreq.onerror=()=>reject(dbreq.error);
  dbreq.onsuccess=()=>{const db=dbreq.result,tx=db.transaction('lists','readwrite');tx.objectStore('lists').delete('m3u:'+id);tx.oncomplete=()=>{db.close();resolve()};tx.onabort=()=>{db.close();reject(tx.error)}};
 });
}
function readM3ULists(){
 return new Promise((resolve,reject)=>{
  const dbreq=indexedDB.open('ivory-channels',1);
  dbreq.onupgradeneeded=()=>dbreq.result.createObjectStore('lists');
  dbreq.onerror=()=>reject(dbreq.error);
  dbreq.onsuccess=()=>{const db=dbreq.result,tx=db.transaction('lists','readonly'),store=tx.objectStore('lists'),keys=store.getAllKeys(),values=store.getAll();tx.oncomplete=()=>{db.close();resolve(values.result.filter((value,index)=>String(keys.result[index]).startsWith('m3u:')))};tx.onabort=()=>{db.close();reject(tx.error)}};
 });
}
function newM3UId(){return 'm3u-'+(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2))}
const origSave = save;
save = function(){const saved=state.lists;state.lists=[];try{origSave()}finally{state.lists=saved}};

// Restaurar caché desde disco al arrancar (0 segundos de espera)
(async function restoreDiskCache(){
  try {
    let stored=await readM3ULists();
    const byId=new Map();
    for(const item of state.lists||[]){if(!item||item.xt)continue;if(!item.id)item.id=newM3UId();byId.set(item.id,item);await saveM3UList(item)}
    for(const item of stored)if(item?.id&&!byId.has(item.id))byId.set(item.id,item);
    state.lists=Array.from(byId.values());
    for(let k=lists.length-1;k>=1;k--)if(!lists[k].xt)lists.splice(k,1);
    lists.push(...state.lists);
    save();
    if(nativeApp){
      const cachedList=await channelCache();
      if (cachedList && Array.isArray(cachedList.items) && cachedList.items.length) {
        for (let k = lists.length - 1; k >= 0; k--) if (lists[k].xt) lists.splice(k, 1);
        lists.push(cachedList);
        load(lists.length - 1);
      }else if(state.lists.length)load(lists.length-1);
    }else if(state.lists.length)load(lists.length-1);
  } catch {}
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
  const recent = list.recent || [], target = id('recent');
  id('shelfTitle').textContent = recent.length ? 'Vistos recientemente' : 'Explorar catálogo';
  id('clear').hidden = !recent.length;
  const items = recent.length ? recent.map(k => list.items.find(c => historyKey(c) === k)).filter(Boolean) : list.items.slice(1, 9);
  target.replaceChildren();
  for (const c of items){
    const btn = document.createElement('button');
    btn.append(tile(c), title(c));
    btn.onclick = () => choose(c, true);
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
    let listIndex = -1;
    const BATCH_SIZE = 6;

    for (let i = 0; i < sortedCats.length; i += BATCH_SIZE) {
      if (controller.signal.aborted) return;
      const batch = sortedCats.slice(i, i + BATCH_SIZE);
      if (account.open) {
        issue.textContent = `Cargando canales (${Math.min(i + BATCH_SIZE, sortedCats.length)}/${sortedCats.length} · ${tvItems.length} listos)…`;
      }
      const results = await Promise.all(
        batch.map(cat => api({ action: 'get_live_streams', ...(cat.category_id==null?{}:{category_id:String(cat.category_id)}) }).then(s => ({ cat, s })).catch(() => ({ cat, s: [] })))
      );

      if(controller.signal.aborted)return;
      for (const { cat, s } of results) {
        if (!Array.isArray(s)) continue;
        for (const c of s) {
          if (/^\d+$/.test(String(c.stream_id))) {
            tvItems.push({
              name: c.name || 'Canal ' + (tvItems.length + 1),
              i: tvItems.length,
              group: cat.category_name || 'TV General',
              xid: 'xt-live:' + server + ':' + c.stream_id,
              hls: false,
              url: server + '/live/' + encodeURIComponent(user) + '/' + encodeURIComponent(password) + '/' + c.stream_id + '.ts'
            });
          }
        }
      }

      if (tvItems.length > 0 && account.open) {
        state.server = server; save();
        for (let k = lists.length - 1; k >= 0; k--) if (lists[k].xt) lists.splice(k, 1);
        lists.push({ name: 'Xtream · TV (' + tvItems.length + '+)', items: tvItems, xt: true });
        listIndex = lists.length - 1;
        lists[listIndex].name="Xtream · TV ("+tvItems.length+")"; load(listIndex);
        pending=null;
        account.close();
      } else if (listIndex >= 0 && lists[listIndex]) {
        lists[listIndex].name = 'Xtream · TV (' + tvItems.length + ')';
        lists[listIndex].items = tvItems;
      }
    }

    if (!tvItems.length) throw Error('empty');
    if (listIndex >= 0) {
      lists[listIndex].name="Xtream · TV ("+tvItems.length+")"; load(listIndex);
      if(nativeApp)await channelCache(lists[listIndex]).catch(()=>{});
    }
  } catch (err) {
    if (account.open) {
      issue.textContent = err.name === 'AbortError' ? 'Tiempo agotado.' : err.message === 'auth' ? 'Usuario o contraseña incorrectos.' : err.message === 'empty' ? 'La cuenta no tiene canales.' : (err.message || 'Error al descargar canales.');
    }
  } finally {
    loadingChannels=null;
    clearTimeout(timer);
    connect.disabled = false;
  }
};

// Importador M3U extendido (#EXTVLCOPT + #KODIPROP)
function parseExtendedM3U(text, baseUrl, listName){
  if(/^#EXT-X-/m.test(String(text||''))) return parse(text,baseUrl,listName);
  const items = [];
  const lines = String(text || '').split(/\r?\n/);
  let meta = { name:'', group:listName || 'Canales', logo:'', ua:'', ref:'', org:'', drmKey:'' };
  for (let raw of lines){
    const l = raw.trim();
    if (!l) continue;
    if (l.startsWith('#EXTINF:')){
      const comma = l.indexOf(',');
      meta.name = comma >= 0 ? l.slice(comma + 1).trim() : 'Canal';
      const grp = l.match(/group-title="([^"]*)"/i);
      const lg = l.match(/tvg-logo="([^"]*)"/i);
      if (grp && grp[1]) meta.group = grp[1].trim();
      if (lg && lg[1]) meta.logo = lg[1].trim();
    } else if (l.startsWith('#EXTVLCOPT:')){
      const opt = l.slice(11).trim();
      if (/^http-user-agent=/i.test(opt)) meta.ua = opt.slice(16).trim();
      else if (/^http-referrer=/i.test(opt)) meta.ref = opt.slice(14).trim();
      else if (/^http-origin=/i.test(opt)) meta.org = opt.slice(12).trim();
    } else if (l.startsWith('#KODIPROP:')){
      const prop = l.slice(10).trim();
      if (/^inputstream\.adaptive\.license_key=/i.test(prop)) meta.drmKey = prop.split('=')[1]?.trim() || '';
    } else if (!l.startsWith('#')){
      try {
        const absUrl = baseUrl ? new URL(l, baseUrl).href : new URL(l).href;
        items.push({
          name: meta.name || ('Canal ' + (items.length + 1)),
          i: items.length,
          group: meta.group || listName || 'Canales',
          logo: meta.logo || '',
          url: absUrl,
          hls: /\.m3u8/i.test(absUrl),
          mpd: /\.mpd/i.test(absUrl),
          ua: meta.ua,
          ref: meta.ref,
          org: meta.org,
          drmKey: meta.drmKey
        });
      } catch {}
      meta = { name:'', group:listName || 'Canales', logo:'', ua:'', ref:'', org:'', drmKey:'' };
    }
  }
  return items.length ? items : parse(text, baseUrl, listName);
}

function nativePlaylistResponse(url){
  const native=window.IvoryNetwork;
  const meta=JSON.parse(native.downloadPlaylist(url,current?.ua||state.ua||'',current?.ref||state.ref||'',current?.org||'',state.proxy||''));
  if(meta.error)throw new Error(meta.error);
  const token=meta.token,size=Number(meta.size)||0;let offset=0,released=false;
  const release=()=>{if(!released){released=true;native.releasePlaylist(token)}};
  const stream=new ReadableStream({
    pull(controller){
      try{
        if(offset>=size){release();controller.close();return}
        const encoded=native.readPlaylist(token,offset,262144);
        if(!encoded){release();controller.close();return}
        const raw=atob(encoded),bytes=new Uint8Array(raw.length);
        for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
        offset+=bytes.length;controller.enqueue(bytes);
        if(offset>=size){release();controller.close()}
      }catch(error){release();controller.error(error)}
    },
    cancel(){release()}
  });
  const response=new Response(stream,{status:meta.status||200,headers:{'Content-Type':meta.type||'text/plain; charset=utf-8'}});
  Object.defineProperty(response,'url',{value:meta.url||url});
  return response;
}

async function parsePlaylistResponse(response,baseUrl,listName){
  if(!response.body)return parseExtendedM3U(await response.text(),baseUrl,listName);
  const reader=response.body.getReader(),decoder=new TextDecoder();let rest='',hls=false,meta={name:'',group:listName||'Canales',logo:'',ua:'',ref:'',org:'',drmKey:''};const items=[];
  const line=raw=>{
    const l=raw.trim();if(!l)return;
    if(l.startsWith('#EXT-X-')){hls=true;return}
    if(l.startsWith('#EXTINF:')){
      const comma=l.indexOf(',');meta.name=comma>=0?l.slice(comma+1).trim():'Canal';
      const group=l.match(/group-title="([^"]*)"/i),logo=l.match(/tvg-logo="([^"]*)"/i);
      if(group&&group[1])meta.group=group[1].trim();if(logo&&logo[1])meta.logo=logo[1].trim();
    }else if(l.startsWith('#EXTVLCOPT:')){
      const option=l.slice(11).trim();
      if(/^http-user-agent=/i.test(option))meta.ua=option.slice(16).trim();
      else if(/^http-referrer=/i.test(option))meta.ref=option.slice(14).trim();
      else if(/^http-origin=/i.test(option))meta.org=option.slice(12).trim();
    }else if(l.startsWith('#KODIPROP:')){
      const property=l.slice(10).trim();if(/^inputstream\.adaptive\.license_key=/i.test(property))meta.drmKey=property.split('=')[1]?.trim()||'';
    }else if(!l.startsWith('#')){
      try{const absolute=new URL(l,baseUrl).href;items.push({name:meta.name||'Canal '+(items.length+1),i:items.length,group:meta.group||listName||'Canales',logo:meta.logo||'',url:absolute,hls:/\.m3u8/i.test(absolute),mpd:/\.mpd/i.test(absolute),ua:meta.ua,ref:meta.ref,org:meta.org,drmKey:meta.drmKey})}catch{}
      meta={name:'',group:listName||'Canales',logo:'',ua:'',ref:'',org:'',drmKey:''};
    }
  };
  try{
    while(true){const {value,done}=await reader.read();if(done)break;const lines=(rest+decoder.decode(value,{stream:true})).split(/\r?\n/);rest=lines.pop();for(const item of lines){line(item);if(hls)break}if(hls){await reader.cancel();break}}
    if(!hls){rest+=decoder.decode();if(rest)line(rest)}
  }catch(error){try{await reader.cancel()}catch{}throw error}
  if(hls)return parse('#EXT-X-VERSION:3',baseUrl,listName);
  return items.length?items:[];
}

id('importForm').onsubmit = async e => {
  e.preventDefault();
  let f = id('file').files[0], url = id('url').value.trim(), name = id('listName').value.trim() || f?.name || 'Lista ' + lists.length;
  id('submitList').disabled = true;
  id('submitList').textContent = 'Cargando lista…';
  id('error').textContent = 'Descargando canales…';
  try {
    let parsedItems;
    if (f){ url = ''; const s = await f.text(); parsedItems = parseExtendedM3U(s,url,name); }
    else {
      if (!/^https?:\/\//i.test(url)) throw Error('Introduce una URL http:// o https:// válida.');
      const r = location.hostname==='appassets.androidplatform.net'&&window.IvoryNetwork?.downloadPlaylist ? nativePlaylistResponse(url) : await fetch(url, { signal: AbortSignal.timeout(45000) });
      if (!r.ok) throw Error('El servidor respondió HTTP ' + r.status + '.');
      url = r.url || url;
      parsedItems = await parsePlaylistResponse(r,url,name);
    }
    if (!parsedItems.length) throw Error('No se encontraron canales válidos.');
    let a = { id:newM3UId(), name, items: parsedItems };
    await saveM3UList(a);
    lists.push(a); state.lists.push(a); save(); load(lists.length - 1);
    id('error').textContent = '';
    id('importer').close(); e.target.reset();
  } catch (err) {
    id('error').textContent = err.message || 'No se pudo descargar la lista.';
  } finally {
    id('submitList').disabled = false;
    id('submitList').textContent = 'Importar';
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
if (!nativeApp && 'serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
load(lists.length - 1);
