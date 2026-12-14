// 1. Interceptor global de fetch() para saltar CORS y bloqueos HTTP mediante el túnel 127.0.0.1:37371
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

// 2. Registrar INMEDIATAMENTE el botón Xtream Codes antes de cualquier otra función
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

// 3. Historial y estantería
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

// 4. Envío de formulario Xtream Codes (TV + Películas + Series)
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
  issue.textContent = 'Conectando con ' + base.host + '…';

  async function api(action){
    const u = new URL(server + '/player_api.php');
    u.search = new URLSearchParams({ username: user, password, ...(action ? { action } : {}) });
    const res = await fetch(u.href, { signal: controller.signal });
    if (res.status === 401 || res.status === 403) throw Error('auth');
    if (!res.ok) throw Error('HTTP ' + res.status);
    return res.json();
  }

  try {
    const data = await api();
    const info = data?.user_info;
    if (!info || Number(info.auth) !== 1) throw Error('auth');
    if (info.status && info.status.toLowerCase() !== 'active') throw Error('Cuenta inactiva (' + info.status + ')');
    issue.textContent = 'Descargando TV, Películas y Series…';

    const [liveCats, liveStreams, vodCats, vodStreams] = await Promise.all([
      api('get_live_categories').catch(() => []),
      api('get_live_streams').catch(() => []),
      api('get_vod_categories').catch(() => []),
      api('get_vod_streams').catch(() => [])
    ]);

    const liveNames = new Map((Array.isArray(liveCats) ? liveCats : []).map(g => [String(g.category_id), g.category_name]));
    const vodNames = new Map((Array.isArray(vodCats) ? vodCats : []).map(g => [String(g.category_id), g.category_name]));

    const tvItems = (Array.isArray(liveStreams) ? liveStreams : []).filter(c => /^\d+$/.test(String(c.stream_id))).map((c, i) => ({
      name: c.name || 'Canal ' + (i + 1), i, group: liveNames.get(String(c.category_id)) || 'TV General',
      xid: 'xt-live:' + server + ':' + c.stream_id, hls: false,
      url: server + '/live/' + encodeURIComponent(user) + '/' + encodeURIComponent(password) + '/' + c.stream_id + '.ts'
    }));

    const vodItems = (Array.isArray(vodStreams) ? vodStreams : []).filter(c => /^\d+$/.test(String(c.stream_id))).map((c, i) => ({
      name: c.name || 'Película ' + (i + 1), i, group: vodNames.get(String(c.category_id)) || 'Películas',
      xid: 'xt-vod:' + server + ':' + c.stream_id, hls: (c.container_extension === 'm3u8'),
      url: server + '/movie/' + encodeURIComponent(user) + '/' + encodeURIComponent(password) + '/' + c.stream_id + '.' + (c.container_extension || 'mp4')
    }));

    if (!tvItems.length && !vodItems.length) throw Error('empty');
    if (controller.signal.aborted) return;

    state.server = server; save();
    for (let idx = lists.length - 1; idx >= 0; idx--) if (lists[idx].xt) lists.splice(idx, 1);
    if (tvItems.length) lists.push({ name: 'Xtream · TV (' + tvItems.length + ')', items: tvItems, xt: true });
    if (vodItems.length) lists.push({ name: 'Xtream · Películas (' + vodItems.length + ')', items: vodItems, xt: true });
    load(lists.length - 1);
    account.close();
  } catch (err) {
    issue.textContent = err.message === 'auth' ? 'Usuario o contraseña incorrectos.' : err.message === 'empty' ? 'La cuenta no tiene canales.' : (err.message || 'No se pudo conectar al servidor.');
  } finally {
    clearTimeout(timer);
    connect.disabled = false;
  }
};

// 5. Extensiones de reproducción (.ts, túnel y VLC) protegidas en try/catch
try {
  const bar = document.querySelector('.bar'), fullBtn = id('full');
  if (bar && fullBtn && !id('vlcBtn')) {
    const btn = document.createElement('button');
    btn.id = 'vlcBtn'; btn.className = 'push'; btn.textContent = 'VLC';
    btn.style.cssText = 'font-size:12px;font-weight:800;padding:6px 10px;border:1px solid #ffffff33';
    fullBtn.classList.remove('push');
    btn.onclick = () => { if (current?.url && window.ivoryNative) window.ivoryNative.openVlc(current.url); };
    bar.insertBefore(btn, fullBtn);
  }
  const s1 = document.createElement('script'); s1.src = 'mpegts.min.js'; document.head.appendChild(s1);
  let mts = null;
  const prevChoose = choose;
  choose = function(c, start){ if (mts){ try{ mts.destroy(); }catch{} mts = null; } prevChoose(c, start); };
  const prevToggle = toggle;
  toggle = function(){
    if (!current?.url || playing) return prevToggle();
    const uPlay = 'http://127.0.0.1:37371/p?u=' + encodeURIComponent(current.url);
    const isTs = /\.ts(\?|$)/i.test(current.url) || (!/\.m3u8/i.test(current.url) && /\/live\//i.test(current.url));
    if (isTs && window.mpegts && mpegts.getFeatureList().mseLivePlayback){
      remember(); id('message').textContent = 'Sintonizando flujo TS…'; status(true);
      if (mts){ try{ mts.destroy(); }catch{} mts = null; }
      const m = mts = mpegts.createPlayer({ type: 'mpegts', isLive: true, url: uPlay });
      m.on(mpegts.Events.ERROR, () => { if (m === mts){ m.dead = true; fail(); } });
      m.attachMediaElement(v); m.load();
      v.play().catch(e => { if (e.name !== 'AbortError') fail(); });
      return;
    }
    const realUrl = current.url;
    current.url = uPlay;
    try { prevToggle(); } finally { current.url = realUrl; }
  };
} catch (e) { console.error(e); }

let promptInstall;
window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); promptInstall = event; });
id('install').onclick = async () => { if (promptInstall){ await promptInstall.prompt(); promptInstall = null; } else id('help').showModal(); };
load(lists.length - 1);
