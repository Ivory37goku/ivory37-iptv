const { app, BrowserWindow, protocol, session, Menu, ipcMain, shell } = require('electron');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const https = require('node:https');
const { spawn } = require('node:child_process');

const root = path.join(__dirname, 'ui');
const origin = 'ivory://app/';
const types = { html:'text/html; charset=utf-8', js:'application/javascript', css:'text/css', json:'application/json', png:'image/png', woff2:'font/woff2', otf:'font/otf', wasm:'application/wasm', zip:'application/zip', webmanifest:'application/manifest+json' };

function nodeFetchRaw(urlStr, timeoutMs = 60000, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 8) return reject(new Error('Demasiadas redirecciones'));
    const uObj = new URL(urlStr);
    const client = uObj.protocol === 'https:' ? https : http;
    const req = client.get(uObj, {
      headers: { 'User-Agent': 'IPTVSmartersPlayer', 'Accept': '*/*' },
      timeout: timeoutMs
    }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        res.resume();
        return resolve(nodeFetchRaw(new URL(res.headers.location, urlStr).href, timeoutMs, redirects + 1));
      }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, url: urlStr, text });
      });
    });
    req.on('error', err => reject(err));
    req.on('timeout', () => { req.destroy(); reject(new Error('Tiempo de espera agotado (Timeout)')); });
  });
}

ipcMain.handle('ivory-fetch', async (_event, targetUrl) => {
  try {
    return await nodeFetchRaw(targetUrl, 60000);
  } catch (err) {
    return { ok: false, status: 0, url: targetUrl, error: err.message || String(err) };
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

function startStreamTunnel() {
  const srv = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');
    if (req.method === 'OPTIONS') { res.writeHead(200); return res.end(); }

    const parsed = new URL(req.url, 'http://127.0.0.1:37371');
    const target = parsed.searchParams.get('u');
    if (parsed.pathname !== '/p' || !target) { res.writeHead(400); return res.end('Bad request'); }

    const pipeUpstream = (urlStr, redirects = 0) => {
      if (redirects > 8) { res.writeHead(502); return res.end('Too many redirects'); }
      const uObj = new URL(urlStr);
      const client = uObj.protocol === 'https:' ? https : http;
      const upReq = client.get(uObj, {
        headers: { 'User-Agent': 'IPTVSmartersPlayer', 'Accept': '*/*' },
        timeout: 30000
      }, (upRes) => {
        if ([301, 302, 303, 307, 308].includes(upRes.statusCode) && upRes.headers.location) {
          upRes.resume();
          return pipeUpstream(new URL(upRes.headers.location, urlStr).href, redirects + 1);
        }
        const ct = upRes.headers['content-type'] || 'video/mp2t';
        if (ct.toLowerCase().includes('mpegurl') || uObj.pathname.toLowerCase().endsWith('.m3u8')) {
          let body = '';
          upRes.setEncoding('utf8');
          upRes.on('data', chunk => body += chunk);
          upRes.on('end', () => {
            const rewritten = body.split(/\r?\n/).map(line => {
              const t = line.trim();
              if (t && !t.startsWith('#')) {
                const abs = new URL(t, urlStr).href;
                return 'http://127.0.0.1:37371/p?u=' + encodeURIComponent(abs);
              }
              return line;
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
    };
    pipeUpstream(target);
  });
  srv.listen(37371, '127.0.0.1');
}

app.setName('Ivory37 IPTV');
app.setAppUserModelId('com.ivory37.iptv');
protocol.registerSchemesAsPrivileged([{ scheme: 'ivory', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);

let win;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
  app.whenReady().then(async () => {
    startStreamTunnel();
    protocol.handle('ivory', async request => {
      const url = new URL(request.url);
      const name = url.pathname.slice(1) || 'index.html';
      if (url.host !== 'app' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(name)) return new Response(null, { status: 404 });
      try {
        const content = await fs.readFile(path.join(root, name));
        return new Response(content, { headers: { 'Content-Type': types[name.split('.').pop()] || 'application/octet-stream' } });
      } catch { return new Response(null, { status: 404 }); }
    });
    Menu.setApplicationMenu(null);
    session.defaultSession.setPermissionRequestHandler((wc, permission, done) => done(permission === 'fullscreen' && wc.getURL().startsWith(origin)));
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
    await win.loadURL(origin + 'index.html');
  });
  app.on('window-all-closed', () => app.quit());
}
