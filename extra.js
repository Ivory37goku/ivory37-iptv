(function(){
  const rawFetch = window.fetch.bind(window);
  window.fetch = function(resource, init){
    const urlStr = typeof resource === 'string' ? resource : (resource && resource.url);
    if (urlStr && /^https?:\/\//i.test(urlStr) && !urlStr.startsWith('http://127.0.0.1:37371')) {
      const px = (typeof state !== 'undefined' && state.proxy) ? '&px=' + encodeURIComponent(state.proxy) : '';
      const ua = (typeof state !== 'undefined' && state.ua) ? '&ua=' + encodeURIComponent(state.ua) : '';
      const tunnelUrl = 'http://127.0.0.1:37371/api?u=' + encodeURIComponent(urlStr) + px + ua;
      return rawFetch(tunnelUrl, { cache: 'no-store', signal: init && init.signal }).then(async res => {
        if (!res.ok) {
          const errTxt = await res.text().catch(() => '');
          throw new Error(errTxt || ('Error túnel HTTP ' + res.status));
        }
        return res;
      });
    }
    return rawFetch(resource, init);
  };
})();

const origSave = save;
save = function(){ try { origSave(); } catch(e) {} };

// Restaurar caché desde disco al arrancar (0 segundos de espera)
(async function restoreDiskCache(){
  try {
    const r = await fetch('http://127.0.0.1:37371/cache', { cache: 'no-store' });
    if (r.ok) {
      const cachedList = await r.json();
      if (cachedList && Array.isArray(cachedList.items) && cachedList.items.length) {
        for (let k = lists.length - 1; k >= 0; k--) if (lists[k].xt) lists.splice(k, 1);
        lists.push(cachedList);
        load(lists.length - 1);
      }
    }
  } catch {}
})();

// Registrar inmediatamente Xtream Codes
const account = id('account'), pass = id('pass'), host = id('host'), connect = id('connect');
let pending;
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
    if (!/^https?:\/\//i.test(rawHost)) rawHost = 'http://' + rawHost;
    base = new URL(rawHost);
    if ((base.protocol !== 'https:' && base.protocol !== 'http:') || base.username || base.password || base.search || base.hash || /\.php/i.test(base.pathname)) throw Error();
  } catch {
    id('hostBox').open = true;
    issue.textContent = 'Escribe el servidor (ej. http://servidor:8080) sin get.php.';
    return;
  }
  if (!user) return;
  const server = base.href.replace(/\/+$/, '');
  const controller = pending = new AbortController();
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
        batch.map(cat => api({ action: 'get_live_streams', category_id: String(cat.category_id) }).then(s => ({ cat, s })).catch(() => ({ cat, s: [] })))
      );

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
        load(listIndex);
        account.close();
      } else if (listIndex >= 0 && lists[listIndex]) {
        lists[listIndex].name = 'Xtream · TV (' + tvItems.length + ')';
        lists[listIndex].items = tvItems;
      }
    }

    if (!tvItems.length) throw Error('empty');
    if (listIndex >= 0) {
      load(listIndex);
      fetch('http://127.0.0.1:37371/cache', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(lists[listIndex])
      }).catch(() => {});
    }
  } catch (err) {
    if (account.open) {
      issue.textContent = err.name === 'AbortError' ? 'Tiempo agotado.' : err.message === 'auth' ? 'Usuario o contraseña incorrectos.' : err.message === 'empty' ? 'La cuenta no tiene canales.' : (err.message || 'Error al descargar canales.');
    }
  } finally {
    clearTimeout(timer);
    connect.disabled = false;
  }
};

// Importador M3U extendido (#EXTVLCOPT + #KODIPROP)
function parseExtendedM3U(text, baseUrl, listName){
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

id('importForm').onsubmit = async e => {
  e.preventDefault();
  let f = id('file').files[0], url = id('url').value.trim(), name = id('listName').value.trim() || f?.name || 'Lista ' + lists.length;
  id('submitList').disabled = true;
  id('error').textContent = 'Descargando canales…';
  try {
    let s;
    if (f){ url = ''; s = await f.text(); }
    else {
      if (!/^https?:\/\//i.test(url)) throw Error('Introduce una URL http:// o https:// válida.');
      const r = await fetch(url, { signal: AbortSignal.timeout(45000) });
      s = await r.text();
    }
    if (!s || s.trim().length < 10) throw Error('El servidor devolvió una respuesta vacía.');
    const parsedItems = parseExtendedM3U(s, url, name);
    if (!parsedItems.length) throw Error('No se encontraron canales válidos.');
    let a = { name, items: parsedItems };
    lists.push(a); state.lists.push(a); save(); load(lists.length - 1);
    id('importer').close(); e.target.reset();
  } catch (err) {
    id('error').textContent = err.message || 'No se pudo descargar la lista.';
  } finally {
    id('submitList').disabled = false;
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

  const bar = document.querySelector('.bar'), fullBtn = id('full');
  if (bar && fullBtn && !id('vlcBtn')) {
    const btn = document.createElement('button');
    btn.id = 'vlcBtn'; btn.className = 'push'; btn.textContent = 'VLC';
    btn.style.cssText = 'font-size:12px;font-weight:800;padding:6px 10px;border:1px solid #ffffff33';
    fullBtn.classList.remove('push');
    btn.onclick = () => {
      if (current?.url && window.ivoryNative) window.ivoryNative.openVlc(current.url);
      else if (current?.url) window.open(current.url, '_blank');
    };
    bar.insertBefore(btn, fullBtn);
  }

  let mts = null;
  function stopMts(){
    if (mts){ try{ mts.pause(); mts.unload(); mts.detachMediaElement(); mts.destroy(); }catch{} mts = null; }
  }

  // Interceptar v.src a nivel nativo para que cualquier canal pase por el túnel + mpegts.js
  const srcDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
  Object.defineProperty(v, 'src', {
    get(){ return srcDesc.get.call(this); },
    set(rawUrl){
      stopMts();
      if (!rawUrl || rawUrl.startsWith('blob:') || rawUrl.startsWith('http://127.0.0.1:37371')) {
        return srcDesc.set.call(this, rawUrl);
      }
      const px = state.proxy ? '&px=' + encodeURIComponent(state.proxy) : '';
      const ua = (current?.ua || state.ua) ? '&ua=' + encodeURIComponent(current?.ua || state.ua) : '';
      const ref = (current?.ref || state.ref) ? '&ref=' + encodeURIComponent(current?.ref || state.ref) : '';
      const uPlay = 'http://127.0.0.1:37371/p?u=' + encodeURIComponent(rawUrl) + px + ua + ref;
      const isTs = /\.ts(\?|$)/i.test(rawUrl) || (!/\.m3u8/i.test(rawUrl) && /\/live\//i.test(rawUrl));

      if (isTs && window.mpegts && mpegts.getFeatureList().mseLivePlayback) {
        id('message').textContent = 'Sintonizando canal…';
        status(true);
        const m = mts = mpegts.createPlayer(
          { type: 'mpegts', isLive: true, url: uPlay },
          { enableWorker: false, liveBufferLatencyChasing: true, liveBufferLatencyMaxLatency: 3.5, liveBufferLatencyMinRemain: 0.8 }
        );
        m.on(mpegts.Events.ERROR, () => { if (m === mts) { stopMts(); fail(); } });
        m.attachMediaElement(v);
        m.load();
        v.play().catch(e => { if (e.name !== 'AbortError') fail(); });
        return;
      }
      return srcDesc.set.call(this, uPlay);
    }
  });
} catch (e) { console.error(e); }

let promptInstall;
window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); promptInstall = event; });
id('install').onclick = async () => { if (promptInstall){ await promptInstall.prompt(); promptInstall = null; } else id('help').showModal(); };
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
load(lists.length - 1);
