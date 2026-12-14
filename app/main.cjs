const { app, BrowserWindow, session, Menu, ipcMain, shell } = require('electron');
const fsSync = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const https = require('node:https');
const { spawn } = require('node:child_process');

const root = path.join(__dirname, 'ui');

function buildRequestHeaders(targetHost, custom = {}) {
  const headers = {
    'User-Agent': custom.ua || 'Lavf/60.16.100',
    'Accept': '*/*',
    'Connection': 'keep-alive'
  };
  if (custom.ref) headers['Referer'] = custom.ref;
  if (custom.org) headers['Origin'] = custom.org;
  return headers;
}

function tunnelFetch(urlStr, opts = {}, timeoutMs = 120000, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 8) return reject(new Error('Demasiadas redirecciones'));
    const target = new URL(urlStr);
    const headers = buildRequestHeaders(target.host, opts);
    let reqOptions, client;

    if (opts.proxy && /^http:\/\//i.test(opts.proxy)) {
      const px = new URL(opts.proxy);
      client = http;
      headers['Host'] = target.host;
      reqOptions = {
        hostname: px.hostname,
        port: px.port || 80,
        path: urlStr,
        method: 'GET',
        headers,
        timeout: timeoutMs
      };
    } else {
      client = target.protocol === 'https:' ? https : http;
      reqOptions = {
        hostname: target.hostname,
        port: target.port || (target.protocol === 'https:' ? 443 : 80),
        path: target.pathname + target.search,
        method: 'GET',
        headers,
        timeout: timeoutMs
      };
    }

    const req = client.request(reqOptions, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        res.resume();
        const nextUrl = new URL(res.headers.location, urlStr).href;
        return resolve(tunnelFetch(nextUrl, opts, timeoutMs, redirects + 1));
      }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, url: urlStr, text });
      });
    });
    req.on('error', err => reject(err));
    req.on('timeout', () => { req.destroy(); reject(new Error('Tiempo de espera agotado (posible bloqueo ISP o servidor caído)')); });
    req.end();
  });
}

ipcMain.handle('ivory-fetch', async (_event, payload) => {
  const url = typeof payload === 'string' ? payload : payload.url;
  const opts = typeof payload === 'object' ? payload : {};
  try {
    return await tunnelFetch(url, opts, 120000);
  } catch (err) {
    return { ok: false, status: 0, url, error: err.message || String(err) };
  }
});

ipcMain.handle('ivory-vlc', async (_event, streamUrl) => {
  const vlcPaths = [
    'C:\\Program Files\\VideoLAN\\VLC\\vlc.exe',
    'C:\\Program Files (x86)\\VideoLAN\\VLC\\vlc.exe'
  ];
  const found = vlcPaths.find(p => fsSync.existsSync(p));
  if (found) {
    spawn(found, [streamUrl], { detached: true, stdio: 'ignore' }).unref();
    return { ok: true };
  }
  await shell.openExternal(streamUrl);
  return { ok: false };
});

// Servidor proxy local con soporte para /api (Xtream/M3U) y /p (streaming .mpd, .m3u8, .ts con cabeceras)
function startStreamTunnel() {
  const srv = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');
    if (req.method === 'OPTIONS') { res.writeHead(200); return res.end(); }

    const parsed = new URL(req.url, 'http://127.0.0.1:37371');
    const targetUrl = parsed.searchParams.get('u');
    const opts = {
      proxy: parsed.searchParams.get('px') || '',
      ua: parsed.searchParams.get('ua') || '',
      ref: parsed.searchParams.get('ref') || '',
      org: parsed.searchParams.get('org') || ''
    };

    if (!targetUrl) { res.writeHead(400); return res.end('Falta parametro u'); }

    if (parsed.pathname === '/api') {
      tunnelFetch(targetUrl, opts, 120000)
        .then(r => {
          res.writeHead(r.status || 200, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end(r.text);
        })
        .catch(err => {
          res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end(err.message || 'Error de red');
        });
      return;
    }

    if (parsed.pathname !== '/p') { res.writeHead(404); return res.end('Not found'); }

    const pipeUpstream = (urlStr, redirects = 0) => {
      if (redirects > 8) { res.writeHead(502); return res.end('Too many redirects'); }
      const target = new URL(urlStr);
      const headers = buildRequestHeaders(target.host, opts);
      let reqOptions, client;

      if (opts.proxy && /^http:\/\//i.test(opts.proxy)) {
        const px = new URL(opts.proxy);
        client = http;
        headers['Host'] = target.host;
        reqOptions = {
          hostname: px.hostname, port: px.port || 80, path: urlStr, method: 'GET',
          headers, timeout: 30000
        };
      } else {
        client = target.protocol === 'https:' ? https : http;
        reqOptions = {
          hostname: target.hostname, port: target.port || (target.protocol === 'https:' ? 443 : 80),
          path: target.pathname + target.search, method: 'GET',
          headers, timeout: 30000
        };
      }

      const upReq = client.request(reqOptions, (upRes) => {
        if ([301, 302, 303, 307, 308].includes(upRes.statusCode) && upRes.headers.location) {
          upRes.resume();
          return pipeUpstream(new URL(upRes.headers.location, urlStr).href, redirects + 1);
        }
        const ct = upRes.headers['content-type'] || 'video/mp2t';
        const suffix =
          (opts.proxy ? '&px=' + encodeURIComponent(opts.proxy) : '') +
          (opts.ua ? '&ua=' + encodeURIComponent(opts.ua) : '') +
          (opts.ref ? '&ref=' + encodeURIComponent(opts.ref) : '') +
          (opts.org ? '&org=' + encodeURIComponent(opts.org) : '');

        if (ct.toLowerCase().includes('mpegurl') || target.pathname.toLowerCase().endsWith('.m3u8')) {
          let body = '';
          upRes.setEncoding('utf8');
          upRes.on('data', chunk => body += chunk);
          upRes.on('end', () => {
            const rewritten = body.split(/\r?\n/).map(line => {
              const t = line.trim();
              if (t && !t.startsWith('#')) {
                const abs = new URL(t, urlStr).href;
                return 'http://127.0.0.1:37371/p?u=' + encodeURIComponent(abs) + suffix;
              }
              return line.replace(/URI="([^"]+)"/gi, (_m, uri) => {
                const abs = new URL(uri, urlStr).href;
                return 'URI="http://127.0.0.1:37371/p?u=' + encodeURIComponent(abs) + suffix + '"';
              });
            }).join('\n');
            res.writeHead(upRes.statusCode || 200, { 'Content-Type': 'application/vnd.apple.mpegurl; charset=utf-8' });
            res.end(rewritten);
          });
        } else {
          res.writeHead(upRes.statusCode || 200, { 'Content-Type': ct });
          upRes.pipe(res);
        }
      });
      upReq.on('error', err => { if (!res.headersSent) { res.writeHead(502); res.end(err.message); } });
      upReq.on('timeout', () => { upReq.destroy(); });
      upReq.end();
    };
    pipeUpstream(targetUrl);
  });
  srv.listen(37371, '127.0.0.1');
}

app.setName('Ivory37 IPTV');
app.setAppUserModelId('com.ivory37.iptv');

let win;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
  app.whenReady().then(async () => {
    app.configureHostResolver({
      secureDnsMode: 'automatic',
      secureDnsServers: ['https://cloudflare-dns.com/dns-query', 'https://dns.google/dns-query']
    });
    startStreamTunnel();
    Menu.setApplicationMenu(null);
    session.defaultSession.setPermissionRequestHandler((_wc, permission, done) => done(permission === 'fullscreen'));
    win = new BrowserWindow({
      width: 1250, height: 840, minWidth: 380, minHeight: 520, backgroundColor: '#091019',
      icon: path.join(root, '512.png'), title: 'Ivory37 IPTV',
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: false,
        webSecurity: false,
        allowRunningInsecureContent: true
      }
    });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', e => e.preventDefault());
    win.webContents.on('will-redirect', e => e.preventDefault());
    await win.loadFile(path.join(root, 'index.html'));
  });
  app.on('window-all-closed', () => app.quit());
}
