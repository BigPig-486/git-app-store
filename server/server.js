'use strict';
/**
 * Git App-Store 服务端
 * 静态托管网页版 + REST API（邮箱验证码登录、评分评论审核、更新检测、内置浏览器代理、自制应用托管）
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

const dbm = require('./lib/db');
const mail = require('./lib/mail');
const gh = require('./lib/github');
const { moderate } = require('./lib/moderation');
const { STORE_APPS, customApps } = require('./lib/seed');

const PORT = Number(process.env.PORT || 2041);
const WEB_DIR = path.join(__dirname, '..', 'web');
const DL_DIR = path.join(__dirname, 'downloads');
const SHOT_DIR = path.join(__dirname, 'shots');
const UP_DIR = dbm.UPLOAD_DIR;
const BASE = process.env.PUBLIC_BASE || 'https://your-server.example.com';

if (!fs.existsSync(DL_DIR)) fs.mkdirSync(DL_DIR, { recursive: true });

const db = dbm.load();

function json(res, code, obj) {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS'
  });
  res.end(JSON.stringify(obj));
}
function readBody(req, limit = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('body too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function readJson(req) {
  const raw = await readBody(req);
  if (!raw.length) return {};
  try { return JSON.parse(raw.toString('utf8')); } catch (e) { return {}; }
}
function clientIp(req) { return (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(); }

const SESSION_DAYS = 30;
function userByToken(req) {
  let token = '';
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) token = h.slice(7);
  if (!token) {
    const m = (req.headers.cookie || '').match(/gas_token=([^;]+)/);
    if (m) token = m[1];
  }
  if (!token) return null;
  const s = db.sessions[token];
  if (!s) return null;
  if (s.exp < Date.now()) { delete db.sessions[token]; dbm.save(); return null; }
  const u = db.users.find((x) => x.id === s.userId);
  if (!u || u.banned) return null;
  return u;
}
function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id, email: u.email, name: u.name, bio: u.bio || '', avatar: u.avatar || '',
    role: u.role, admin: dbm.isAdmin(u), createdAt: u.createdAt, banned: !!u.banned
  };
}
/* 验证码覆盖（调试）：开启后除真实邮件验证码外，还接受 settings.devCode.code */
function devCodePublic() {
  const d = (db.settings && db.settings.devCode) || {};
  return { enabled: !!d.enabled, code: d.enabled ? String(d.code || '') : '' };
}
function devCodeMatches(code) {
  const d = (db.settings && db.settings.devCode) || {};
  return !!(d.enabled && d.code && String(code || '').trim() === String(d.code).trim());
}
function newSession(user) {
  const token = crypto.randomBytes(24).toString('hex');
  db.sessions[token] = { userId: user.id, exp: Date.now() + SESSION_DAYS * 864e5 };
  dbm.save();
  return token;
}

const rate = new Map();
function limited(key, ms) {
  const now = Date.now();
  const last = rate.get(key) || 0;
  if (now - last < ms) return true;
  rate.set(key, now);
  return false;
}

function ratingOf(appId) {
  const list = db.reviews.filter((r) => r.appId === appId && r.status === 'approved');
  const count = list.length;
  if (!count) return { avg: 0, count: 0, dist: [0, 0, 0, 0, 0] };
  const dist = [0, 0, 0, 0, 0];
  let sum = 0;
  for (const r of list) { sum += r.rating; dist[5 - r.rating] += 1; }
  return { avg: Math.round((sum / count) * 10) / 10, count, dist };
}

async function allApps() {
  const ghApps = await gh.allApps().catch(() => []);
  return ghApps.concat(STORE_APPS, customApps(BASE), db.catalog);
}
/* 成人内容判定：GitHub 仓库 topics/tags、或目录里手工标记的 adult */
const ADULT_RE = /(^|[\s,;:_-])(nsfw|adult|18\+|hentai|porn|porno|xxx|erotic|sex|sexy|r18)([\s,;:_-]|$)/i;
function isAdult(app) {
  if (!app) return false;
  if (app.adult === true) return true;
  const tags = [].concat(app.tags || [], app.topics || []);
  return tags.some((t) => ADULT_RE.test(String(t || '')));
}
function decorate(app) {
  const r = ratingOf(app.id);
  return Object.assign({}, app, { rating: r, reviews: r.count, downloads: app.downloads || 0, adult: isAdult(app) });
}

function filterSort(list, q) {
  let out = list.slice();
  const tab = q.get('tab') || 'featured';
  const platform = q.get('platform') || '';
  const type = q.get('type') || '';
  const keyword = (q.get('q') || '').trim().toLowerCase();
  const category = (q.get('category') || '').trim();

  if (platform && platform !== 'all') out = out.filter((a) => (a.platform || []).includes(platform));
  if (type && type !== 'all') out = out.filter((a) => a.type === type);
  if (category && category !== 'all') out = out.filter((a) => (a.category || '') === category);
  if (keyword) {
    out = out.filter((a) => {
      const hay = [a.name, a.developer, a.description, a.packageName, a.fullName, (a.tags || []).join(' ')]
        .filter(Boolean).join(' ').toLowerCase();
      return hay.includes(keyword);
    });
  }
  const score = (a) => (a.pin ? 1e9 : 0) + (a.stars || 0) + (a.rating && a.rating.count ? a.rating.avg * 40 * a.rating.count : 0) + (a.featured ? 5000 : 0);
  switch (tab) {
    case 'popular': out.sort((a, b) => score(b) - score(a)); break;
    case 'updated': out.sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0)); break;
    case 'new': out.sort((a, b) => new Date(b.createdAt || b.updatedAt || 0) - new Date(a.createdAt || a.updatedAt || 0)); break;
    case 'store': out = out.filter((a) => a.type === 'store'); break;
    case 'custom': out = out.filter((a) => a.type === 'custom'); break;
    case 'featured': out.sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || score(b) - score(a)); break;
    default: out.sort((a, b) => score(b) - score(a));
  }
  return out;
}

const slim = (a) => ({
  id: a.id, type: a.type, name: a.name, developer: a.developer, description: a.description,
  icon: a.icon || '', color: a.color || '#FFB300', platform: a.platform || [],
  version: a.version || '', category: a.category || '', packageName: a.packageName || '',
  stars: a.stars, forks: a.forks, language: a.language, license: a.license,
  featured: !!a.featured, updatedAt: a.updatedAt, rating: a.rating, reviews: a.reviews,
  tags: (a.tags || []).slice(0, 6), sourceUrl: a.sourceUrl || '', storeUrl: a.storeUrl || '', shots: a.shots || [],
  license: a.license || '', downloadUrl: a.downloadUrl || '', size: a.size || 0, releases: (a.releases || []).slice(0, 8),
  adult: !!a.adult
});

/* ---------------- 内置浏览器代理 ---------------- */
const UA_MOBILE = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
const UA_DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const proxyUrl = (u, mode) => '/api/proxy?url=' + encodeURIComponent(u) + '&mode=' + encodeURIComponent(mode || 'mobile');

function rewriteHtml(html, target, mode) {
  let out = html;
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  out = /<head[^>]*>/i.test(out)
    ? out.replace(/<head([^>]*)>/i, `<head$1><base href="${esc(target)}">`)
    : `<base href="${esc(target)}">` + out;
  if (mode === 'desktop') {
    out = out.replace(/<meta[^>]+name=["']viewport["'][^>]*>/gi, '');
    out = out.replace(/<head([^>]*)>/i, `<head$1><meta name="viewport" content="width=1280, initial-scale=0.55">`);
  }
  const resolve = (href) => {
    try {
      const abs = new URL(href, target).href;
      if (abs.startsWith('javascript:') || abs.startsWith('data:')) return href;
      return proxyUrl(abs, mode);
    } catch (e) { return href; }
  };
  out = out.replace(/(<a\b[^>]*?\bhref\s*=\s*)(["'])([^"']+)\2/gi, (m, p, q2, href) => (href.startsWith('#') ? m : p + q2 + resolve(href) + q2));
  out = out.replace(/(<form\b[^>]*?\baction\s*=\s*)(["'])([^"']+)\2/gi, (m, p, q2, act) => p + q2 + resolve(act) + q2);

  const inject = `<script>
  (function(){
    var MODE=${JSON.stringify(mode)}, BASE=${JSON.stringify(target)};
    function px(u){ try { var a=new URL(u, BASE).href; return '/api/proxy?url='+encodeURIComponent(a)+'&mode='+MODE; } catch(e){ return u; } }
    document.addEventListener('click', function(e){
      var a = e.target && e.target.closest ? e.target.closest('a') : null;
      if(!a) return;
      var h = a.getAttribute('href');
      if(!h || h.charAt(0) === '#' || h.indexOf('/api/proxy') === 0) return;
      e.preventDefault();
      try { parent.postMessage({ type:'gas-nav', url: new URL(h, BASE).href }, '*'); } catch(err){ location.href = px(h); }
    }, true);
    window.open = function(u){ if(u){ try{ parent.postMessage({type:'gas-nav', url:new URL(u,BASE).href},'*'); }catch(e){} } return null; };
    try { parent.postMessage({ type:'gas-meta', url: BASE, title: document.title }, '*'); } catch(e) {}
  })();
  </script>`;
  out = /<\/body>/i.test(out) ? out.replace(/<\/body>/i, inject + '</body>') : out + inject;
  if (!/charset=/i.test(out.slice(0, 2000))) out = out.replace(/<head([^>]*)>/i, '<head$1><meta charset="utf-8">');
  return out;
}

async function handleProxy(req, res, q) {
  const target = q.get('url');
  const mode = q.get('mode') === 'desktop' ? 'desktop' : 'mobile';
  if (!target) return json(res, 400, { error: 'missing url' });
  let u;
  try { u = new URL(target); } catch (e) { return json(res, 400, { error: 'invalid url' }); }
  if (!/^https?:$/.test(u.protocol)) return json(res, 400, { error: 'unsupported protocol' });
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch(u.href, {
      redirect: 'follow',
      signal: ctrl.signal,
      headers: {
        'user-agent': mode === 'desktop' ? UA_DESKTOP : UA_MOBILE,
        'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'sec-fetch-dest': 'document', 'sec-fetch-mode': 'navigate', 'sec-fetch-site': 'none'
      }
    });
    clearTimeout(timer);
    const ct = r.headers.get('content-type') || 'text/html; charset=utf-8';
    if (/text\/html|application\/xhtml/i.test(ct)) {
      const html = rewriteHtml(await r.text(), r.url || u.href, mode);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-GAS-Proxy': '1' });
      return res.end(html);
    }
    const buf = Buffer.from(await r.arrayBuffer());
    res.writeHead(r.status, { 'Content-Type': ct, 'Content-Length': buf.length, 'Cache-Control': 'public, max-age=300' });
    return res.end(buf);
  } catch (e) {
    clearTimeout(timer);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(`<!doctype html><meta charset="utf-8"><style>body{font-family:system-ui;padding:40px;color:#4C4436;background:#FFF8F0}</style>
      <h3>页面无法加载 / Page unavailable</h3><p>${String(e.message || e).slice(0, 200)}</p><p style="color:#8C7A62">${u.href}</p>`);
  }
}

/* ---------------- 静态文件 ---------------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
  '.apk': 'application/vnd.android.package-archive', '.zip': 'application/zip',
  '.exe': 'application/octet-stream', '.woff2': 'font/woff2', '.md': 'text/plain; charset=utf-8'
};
function serveFile(res, file, extraHeaders) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404'); }
    const ext = path.extname(file).toLowerCase();
    const headers = Object.assign({
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600'
    }, extraHeaders || {});
    res.writeHead(200, headers);
    fs.createReadStream(file).pipe(res);
  });
}
function safeJoin(root, rel) {
  const p = path.join(root, path.normalize(rel).replace(/^(\.\.[\\/])+/, ''));
  return p.startsWith(root) ? p : null;
}

/* ---------------- 图标缓存代理 ---------------- */
let SHARP = null;
try { SHARP = require('sharp'); } catch (e) { console.warn('[icon] sharp 不可用，SVG 图标将原样透传'); }
const ICON_DIR = path.join(dbm.DATA_DIR, 'icons');
if (!fs.existsSync(ICON_DIR)) fs.mkdirSync(ICON_DIR, { recursive: true });
const ICON_HOSTS = ['avatars.githubusercontent.com', 'cdn.simpleicons.org', 'api.iconify.design', 'raw.githubusercontent.com',
  'gcore.jsdelivr.net', 'testingcf.jsdelivr.net', 'cdn.jsdelivr.net',
  'dldir1.qq.com', 'dldir1v6.qq.com', 'dl.hdslb.com', 'img.alicdn.com', 'p1.music.126.net'];
const ICON_TTL = 7 * 24 * 3600 * 1000;

async function serveIcon(res, rawUrl) {
  let u;
  try { u = new URL(String(rawUrl || '')); } catch (e) { return json(res, 400, { error: 'bad url' }); }
  if (!/^https?:$/.test(u.protocol) || ICON_HOSTS.indexOf(u.hostname) < 0) return json(res, 400, { error: 'host not allowed' });
  // 统一栅格化为 PNG：SVG / JPEG / WEBP 都能被 WPF、Android、浏览器直接渲染
  const key = crypto.createHash('sha1').update(u.href).digest('hex').slice(0, 24) + '.png';
  const file = path.join(ICON_DIR, key);
  if (fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < ICON_TTL) {
    return serveFile(res, file, { 'Cache-Control': 'public,max-age=604800' });
  }
  try {
    const r = await fetch(u.href, { headers: { 'user-agent': 'Mozilla/5.0 GitAppStore/1.2' }, signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const buf = Buffer.from(await r.arrayBuffer());
    if (!buf.length) throw new Error('empty');
    let out = buf;
    let ct = r.headers.get('content-type') || 'image/png';
    try {
      if (SHARP) {
        const head = buf.slice(0, 400).toString('utf8').toLowerCase();
        const isSvg = /svg/.test(ct) || head.indexOf('<svg') >= 0 || head.indexOf('<?xml') >= 0;
        const isRaster = /jpeg|jpg|png|webp|gif|avif/i.test(ct) || (buf[0] === 0x89 && buf[1] === 0x50);
        if (isSvg) {
          out = await SHARP(buf, { density: 512 })
            .resize(256, 256, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
            .png().toBuffer();
          ct = 'image/png';
        } else if (isRaster) {
          out = await SHARP(buf)
            .resize(256, 256, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
            .png().toBuffer();
          ct = 'image/png';
        }
      }
    } catch (convErr) { /* 转换失败则原样透传 */ }
    fs.writeFileSync(file, out);
    res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'public,max-age=604800' });
    res.end(out);
    return null;
  } catch (e) {
    res.writeHead(302, { Location: '/icon.svg' });
    res.end();
    return null;
  }
}

/* ---------------- 安装包下载代理（带 Content-Disposition，客户端可显示进度） ---------------- */
const DL_HOSTS = [
  'dldir1v6.qq.com', 'dldir1.qq.com', 'dl.hdslb.com', 'dl.google.com', 'download.mozilla.org',
  'github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com',
  'codeload.github.com', 'raw.githubusercontent.com', 'aka.doubaocdn.com', 'dl.picselect.com'
];
function dlHostOk(host) {
  if (DL_HOSTS.indexOf(host) >= 0) return true;
  return /\.(githubusercontent|github|qq|hdslb|alicdn|aliyun|tencent|doubaocdn|gitee|sourceforge)\.(com|net|cn|org)$/.test(host);
}
async function serveDownload(res, rawUrl, nameHint) {
  let u;
  try { u = new URL(String(rawUrl || '')); } catch (e) { return json(res, 400, { error: 'bad url' }); }
  if (!/^https?:$/.test(u.protocol)) return json(res, 400, { error: 'bad protocol' });
  if (!dlHostOk(u.hostname)) return json(res, 403, { error: 'host not allowed: ' + u.hostname });
  try {
    /* 走 openApkStream：它会处理 CDN 的机器人挑战页并在必要时带 Cookie 重放，
       否则直接把 json/html 当安装包存下去，装的时候只会报「解析包失败」 */
    const opened = await openApkStream(u.href);
    if (opened.error) return json(res, 502, { error: opened.error });
    const len = opened.size;
    let name = String(nameHint || '').trim();
    if (!name) {
      const base = decodeURIComponent((u.pathname.split('/').pop() || '').split('?')[0]);
      name = base || 'download.bin';
    }
    name = name.replace(/[^\w.\-\u4e00-\u9fa5]/g, '_').slice(0, 120);
    const head = {
      'Content-Type': opened.contentType || 'application/octet-stream',
      'Content-Disposition': 'attachment; filename="' + name + '"; filename*=UTF-8\'\'' + encodeURIComponent(name),
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Expose-Headers': 'Content-Length,Content-Disposition'
    };
    if (len > 0) head['Content-Length'] = String(len);
    res.writeHead(200, head);
    const upstream = opened.res;
    let closed = false;
    const cleanup = () => { if (closed) return; closed = true; try { upstream.destroy(); } catch (e) {} };
    res.on('close', cleanup);
    upstream.on('error', cleanup);
    upstream.pipe(res);
    return null;
  } catch (e) {
    try { json(res, 502, { error: 'download failed: ' + e.message }); } catch (e2) {}
    return null;
  }
}

/* ---------------- 商店应用 APK 下载代理（穿透 CDN 的机器人挑战） ----------------
 * 应用宝的下载 CDN（腾讯 EdgeOne）现在对「不是浏览器」的请求一律先回一段 ~988 字节的 JS 挑战页，
 * 跑完脚本拿到 __tst_status / EO_Bot_Ssid 两个 Cookie 再请求，才会 302 去真正的 .apk。
 *
 * 不处理它的后果很具体：客户端把这段 HTML 当安装包存下来，安装时报「解析包失败」，
 * 用户看到的现象就是「点了下载没反应 / 下载了装不上」。
 * 这里在服务端把挑战脚本执行一遍（它就是给浏览器跑的普通 JS），拿 Cookie 重放，然后流式转发真包。
 */
const httpsMod = require('https');
const vmMod = require('vm');

const APK_UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
const apkCookieCache = new Map();

function rawGet(u, headers) {
  return new Promise((resolve, reject) => {
    const mod = /^https:/i.test(u) ? httpsMod : http;
    const req = mod.get(u, { headers }, (res) => resolve({ req, res }));
    req.on('error', reject);
    req.setTimeout(30000, () => req.destroy(new Error('timeout')));
  });
}

function readAll(res, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let n = 0;
    res.on('data', (c) => {
      chunks.push(c);
      n += c.length;
      if (limit && n > limit) res.destroy();
    });
    res.on('close', () => resolve(Buffer.concat(chunks)));
    res.on('error', reject);
  });
}

/** 在沙箱里跑挑战页的脚本，收集它写进 document.cookie 的东西 */
function solveBotChallenge(html, pageUrl, ua) {
  const scripts = [...String(html).matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  if (!scripts.length) return '';
  const cookies = [];
  const sandbox = {
    document: {
      set cookie(v) { cookies.push(String(v)); },
      get cookie() { return cookies.join('; '); }
    },
    location: { href: pageUrl, replace() {}, reload() {} },
    navigator: { userAgent: ua },
    console: { log() {}, warn() {}, error() {} },
    atob: (s) => Buffer.from(String(s), 'base64').toString('binary'),
    btoa: (s) => Buffer.from(String(s), 'binary').toString('base64'),
    setTimeout: () => 0
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  for (const code of scripts) {
    try { vmMod.runInNewContext(code, sandbox, { timeout: 3000 }); } catch (e) { /* 单段失败不影响其它段 */ }
  }
  return cookies.map((c) => c.split(';')[0]).filter(Boolean).join('; ');
}

/**
 * 打开一个 APK 直链，返回 { res, size, contentType } 或 { error }。
 * 自动处理：挑战页 → 解 Cookie → 重放；302/301 跳转；同一 CDN 的 Cookie 复用 20 分钟。
 */
async function openApkStream(url) {
  let host = '';
  try { host = new URL(url).hostname; } catch (e) { return { error: 'bad url' }; }
  const cached = apkCookieCache.get(host);
  let cookie = cached && Date.now() - cached.ts < 20 * 60 * 1000 ? cached.cookie : '';

  for (let attempt = 0; attempt < 2; attempt++) {
    const headers = { 'user-agent': APK_UA, accept: '*/*', 'accept-language': 'zh-CN,zh;q=0.9' };
    if (cookie) headers.cookie = cookie;
    let cur = url;
    for (let hop = 0; hop < 6; hop++) {
      let got;
      try { got = await rawGet(cur, headers); } catch (e) { return { error: 'upstream: ' + e.message }; }
      const res = got.res;
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        try { cur = new URL(res.headers.location, cur).href; } catch (e) { return { error: 'bad redirect' }; }
        continue;
      }
      const ct = String(res.headers['content-type'] || '');
      if (ct.indexOf('text/html') >= 0) {
        const body = await readAll(res, 512 * 1024);
        if (attempt === 0) {
          const solved = solveBotChallenge(body.toString('utf8'), cur, APK_UA);
          if (solved) {
            cookie = solved;
            apkCookieCache.set(host, { cookie: solved, ts: Date.now() });
            break; /* 带着新 Cookie 从头再来一次 */
          }
        }
        return { error: 'blocked by cdn' };
      }
      if (res.statusCode !== 200) {
        res.resume();
        return { error: 'upstream HTTP ' + res.statusCode };
      }
      return { res, size: Number(res.headers['content-length'] || 0), contentType: ct, finalUrl: cur };
    }
    if (!cookie) return { error: 'challenge unsolved' };
  }
  return { error: 'challenge unsolved' };
}

/** GET /api/store/download?id=<appId>：把商店应用的官方安装包转给客户端 */
async function serveStoreApkDownload(req, res, id) {
  let links = [];
  try { links = await resolveStoreApk(id); } catch (e) { links = []; }
  if (!links.length) return json(res, 404, { error: '没有解析到该应用的官方安装包直链' });

  let lastErr = '';
  for (const link of links.slice(0, 4)) {
    if (!link || !link.url) continue;
    const opened = await openApkStream(link.url);
    if (opened.error) { lastErr = opened.error; continue; }
    let name = String(link.name || '').replace(/[^\w.\-\u4e00-\u9fa5]/g, '_').slice(0, 100) || 'app.apk';
    if (!/\.apk$/i.test(name)) name += '.apk';
    const head = {
      'Content-Type': 'application/vnd.android.package-archive',
      'Content-Disposition': 'attachment; filename="' + name + '"; filename*=UTF-8\'\'' + encodeURIComponent(name),
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Expose-Headers': 'Content-Length,Content-Disposition'
    };
    if (opened.size > 0) head['Content-Length'] = String(opened.size);
    res.writeHead(200, head);
    const upstream = opened.res;
    let closed = false;
    const cleanup = () => {
      if (closed) return;
      closed = true;
      try { upstream.destroy(); } catch (e) {}
    };
    req.on('close', cleanup);
    res.on('close', cleanup);
    upstream.on('error', cleanup);
    upstream.pipe(res);
    return null;
  }
  return json(res, 502, { error: '下载源都被拦截或不可用：' + (lastErr || 'unknown') });
}

/* ---------------- 商店应用 APK 直链解析 ---------------- */
function storeAppOf(id) {
  return STORE_APPS.find((a) => a.id === id) || null;
}
async function resolveStoreApk(id) {
  const app = storeAppOf(id);
  const pagesAll = ((app && app.apkPages) || []).concat((app && app.versionPages) || []);
  const pages = pagesAll.filter((x, i) => pagesAll.indexOf(x) === i);
  if (!app || !pages.length) return [];
  const cache = (db.settings.storeApk = db.settings.storeApk || {});
  /* v2 前缀：旧缓存里掺了应用宝客户端等无关包，直接跳过 */
  const cacheKey = 'v2:' + id;
  const hit = cache[cacheKey];
  if (hit && Date.now() - hit.ts < 12 * 3600 * 1000 && (hit.links || []).length) return hit.links;
  const found = [];
  for (const page of pages) {
    try {
      const r = await fetch(page, {
        headers: {
          'user-agent': 'Mozilla/5.0 (Linux; Android 13; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
          'accept-language': 'zh-CN,zh;q=0.9'
        },
        signal: AbortSignal.timeout(15000)
      });
      if (!r.ok) continue;
      const html = await r.text();
      const re = /https?:\/\/[A-Za-z0-9./_%?=&;\-]+\.apk[^\s"'<>）)]*/g;
      const urls = (html.match(re) || []).map((s) => s.replace(/&amp;/g, '&'));
      for (const u of urls) {
        if (found.some((x) => x.url === u)) continue;
        const base = u.split('/').pop().split('?')[0];
        /* 应用宝直链把真实文件名放在 fsname= 里，用它才能判断这是哪个应用的包 */
        let realName = '';
        try {
          const fs = new URL(u).searchParams.get('fsname');
          if (fs) realName = decodeURIComponent(fs);
        } catch (e) {}
        found.push({ url: u, name: realName || decodeURIComponent(base), from: page });
      }
    } catch (e) {}
  }
  /* 排序：包名对得上的优先（fsname 以目标包名开头 > 包含包名 > 其他），
     并滤掉第三方商店客户端（应用宝/华为市场等）这种明显不是目标应用的包 */
  const pkg = String(app.packageName || '');
  const junk = /(^|_)(com\.tencent\.android\.qqdownloader|com\.huawei\.appmarket|com\.xiaomi\.market|com\.oppo\.market|com\.vivo\.appstore|com\.qihoo\.appstore)/i;
  const scored = found.map((it) => {
    const n = it.name || '';
    let s = 0;
    if (pkg && n.toLowerCase().startsWith(pkg.toLowerCase() + '_')) s += 100;
    else if (pkg && n.toLowerCase().startsWith(pkg.toLowerCase())) s += 90;
    else if (pkg && n.toLowerCase().includes(pkg.toLowerCase())) s += 50;
    if (junk.test(n) && !(pkg && n.toLowerCase().startsWith(pkg.toLowerCase()))) s -= 200;
    if (it.url.startsWith('https://')) s += 5;
    return Object.assign({ _s: s }, it);
  }).filter((x) => x._s > -100)
    .sort((a, b) => b._s - a._s)
    .slice(0, 6)
    .map((x) => ({ url: x.url, name: x.name, from: x.from }));
  cache[cacheKey] = { ts: Date.now(), links: scored };
  dbm.save();
  return scored;
}

/* ---------------- 普通应用版本检测（微信、抖音等 1000+ 应用） ----------------
 * 数据源：应用宝详情页（结构稳定，含 version_name / apk_url / developer / update_time）
 * 结果按 packageName 缓存 24h，失败缓存 30 分钟。
 */
const VER_TTL = 24 * 3600 * 1000;
const VER_FAIL_TTL = 30 * 60 * 1000;
const verCache = new Map();

function pickRe(html, res, label) {
  for (const r of res) {
    const m = html.match(r);
    if (m && m[1]) {
      const v = String(m[1]).replace(/\\+$/, '').trim();
      if (v && v.toLowerCase() !== label) return v;
    }
  }
  return '';
}

async function resolveVersion(pkg, name) {
  if (!pkg) return null;
  const hit = verCache.get(pkg);
  if (hit && Date.now() - hit.ts < (hit.ok ? VER_TTL : VER_FAIL_TTL)) return hit.ok ? hit.data : null;

  const pages = [
    'https://sj.qq.com/appdetail/' + encodeURIComponent(pkg),
    'https://sj.qq.com/myapp/detail.htm?apkName=' + encodeURIComponent(pkg)
  ];
  for (const page of pages) {
    try {
      const r = await fetch(page, {
        headers: {
          'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          'accept-language': 'zh-CN,zh;q=0.9'
        },
        signal: AbortSignal.timeout(12000)
      });
      if (!r.ok) continue;
      const html = await r.text();
      /* 页面里混着推荐位很多应用，必须锚定本包的 pkg_name 再取字段，避免串号 */
      let idx = html.indexOf('"pkg_name":"' + pkg + '"');
      if (idx < 0) idx = html.indexOf('"packageName":"' + pkg + '"');
      if (idx < 0) idx = html.indexOf('detail_pkgname=' + pkg);
      if (idx < 0) continue;
      const seg = html.slice(Math.max(0, idx - 400), idx + 2200);
      const pick = (res) => {
        for (const re of res) {
          const m = seg.match(re);
          if (m && m[1] && m[1].trim()) return m[1].trim();
        }
        return '';
      };
      const ts = pick([/"update_time"\s*:\s*"?(\d{10})/]);
      const data = {
        packageName: pkg,
        name: pick([/"app_name"\s*:\s*"([^"]+)"/]) || name || '',
        version: pick([
          /"version_name"\s*:\s*"([^"]+)"/,
          /"versionName"\s*:\s*"([^"]+)"/,
          /"version"\s*:\s*"([0-9][0-9.]*)"/
        ]),
        size: Number(pick([/"apk_size"\s*:\s*"?(\d+)/, /"app_size"\s*:\s*"?(\d+)/]) || 0),
        developer: pick([/"developer"\s*:\s*"([^"]+)"/, /"operator"\s*:\s*"([^"]+)"/]),
        updatedAt: ts ? new Date(Number(ts) * 1000).toISOString() : '',
        apkUrl: pick([/"apk_url"\s*:\s*"(https?:[^"]+\.apk[^"]*)"/]),
        storeUrl: page,
        source: 'sj.qq.com'
      };
      if (data.version) {
        verCache.set(pkg, { ts: Date.now(), ok: true, data });
        return data;
      }
      verCache.set(pkg, { ts: Date.now(), ok: false });
    } catch (e) {
      verCache.set(pkg, { ts: Date.now(), ok: false });
    }
  }
  return null;
}

/* ---------------- 商店应用真实图标 ----------------
 * 从应用宝详情页取官方图标（pp.myapp.com），本地缓存 7 天，避免客户端直连被墙/混内容。
 */
const storeIconCache = new Map();
async function resolveStoreIcon(pkgOrId) {
  const pkg = String(pkgOrId || '').replace(/^store:/, '');
  if (!pkg) return null;
  const hit = storeIconCache.get(pkg);
  if (hit && Date.now() - hit.ts < 7 * 24 * 3600 * 1000) return hit;
  const page = 'https://sj.qq.com/appdetail/' + encodeURIComponent(pkg);
  try {
    const r = await fetch(page, {
      headers: {
        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'accept-language': 'zh-CN,zh;q=0.9'
      },
      signal: AbortSignal.timeout(12000)
    });
    if (!r.ok) return null;
    const html = await r.text();
    const idx = html.indexOf('"pkg_name":"' + pkg + '"');
    let iconUrl = '';
    if (idx > 0) {
      const before = html.slice(Math.max(0, idx - 2500), idx + 400);
      const m = before.match(/"icon"\s*:\s*"(https?:\/\/pp\.myapp\.com\/ma_icon[^"]+)"/);
      if (m) iconUrl = m[1];
    }
    if (!iconUrl) {
      const m = html.match(/"icon"\s*:\s*"(https?:\/\/pp\.myapp\.com\/ma_icon[^"]+)"/);
      if (m) iconUrl = m[1];
    }
    if (!iconUrl) return null;
    const img = await fetch(iconUrl.replace(/^http:/, 'https:'), {
      headers: { 'user-agent': 'Mozilla/5.0', referer: 'https://sj.qq.com/' },
      signal: AbortSignal.timeout(12000)
    });
    if (!img.ok) return null;
    const type = img.headers.get('content-type') || 'image/png';
    const buf = Buffer.from(await img.arrayBuffer());
    if (!buf.length) return null;
    const rec = { ts: Date.now(), buf, type };
    storeIconCache.set(pkg, rec);
    return rec;
  } catch (e) {
    return null;
  }
}

async function serveStoreIcon(res, id) {
  const rec = await resolveStoreIcon(id);
  if (!rec) return json(res, 404, { error: 'icon not found' });
  res.writeHead(200, {
    'content-type': rec.type,
    'content-length': rec.buf.length,
    'cache-control': 'public, max-age=604800, immutable',
    'access-control-allow-origin': '*'
  });
  res.end(rec.buf);
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, 'http://localhost');
  const p = urlObj.pathname;
  const q = urlObj.searchParams;

  if (req.method === 'OPTIONS') return json(res, 204, {});
  if (p === '/') { db.stats.visits = (db.stats.visits || 0) + 1; }

  try {
    if (p.startsWith('/api/')) {
      if (p === '/api/health') return json(res, 200, { ok: true, name: db.settings.siteName, time: new Date().toISOString() });

      if (p === '/api/meta') {
        const me = userByToken(req);
        const appsTotal = await allApps().then((l) => l.length).catch(() => 0);
        return json(res, 200, {
          name: db.settings.siteName, version: '1.0.0', clientVersion: db.settings.clientVersion,
          apps: appsTotal,
          mailConfigured: !!(db.settings.mail && db.settings.mail.user && db.settings.mail.pass),
          mailUser: (db.settings.mail && db.settings.mail.user) || '',
          githubToken: !!gh.token(), users: db.users.length, reviews: db.reviews.length,
          pending: db.reviews.filter((r) => r.status === 'pending').length,
          base: BASE, me: publicUser(me),
          devCode: devCodePublic()
        });
      }

      if (p === '/api/client/version') return json(res, 200, { version: db.settings.clientVersion, name: db.settings.siteName });

      if (p === '/api/auth/send-code' && req.method === 'POST') {
        const b = await readJson(req);
        const email = String(b.email || '').trim().toLowerCase();
        const purpose = ['register', 'reset'].includes(b.purpose) ? b.purpose : 'register';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json(res, 400, { error: '邮箱格式不正确 / Invalid email' });
        if (limited('code:' + email, 60000)) return json(res, 429, { error: '发送太频繁，请 60 秒后再试 / Too frequent' });
        const exists = db.users.find((u) => u.email === email);
        if (purpose === 'register' && exists) return json(res, 409, { error: '该邮箱已注册，请直接登录 / Already registered' });
        if (purpose === 'reset' && !exists) return json(res, 404, { error: '该邮箱尚未注册 / Email not found' });
        const code = String(Math.floor(100000 + Math.random() * 900000));
        db.codes[email + ':' + purpose] = { code, exp: Date.now() + 600000, tries: 0 };
        dbm.save();
        const r = await mail.sendCode(email, code, purpose);
        if (!r.ok) {
          const dv = (db.settings.devCode || {});
          if (dv.enabled) return json(res, 200, { ok: true, message: '邮件发送失败，已启用固定验证码覆盖 / Mail failed, use the fixed code', devCode: true, code: String(dv.code || '') });
          return json(res, 502, { error: '邮件发送失败 / Failed: ' + r.error });
        }
        return json(res, 200, { ok: true, message: '验证码已发送，请查收邮箱 / Code sent' });
      }

      if (p === '/api/auth/register' && req.method === 'POST') {
        const b = await readJson(req);
        const email = String(b.email || '').trim().toLowerCase();
        const code = String(b.code || '').trim();
        const password = String(b.password || '');
        const name = String(b.name || '').trim().slice(0, 24) || email.split('@')[0];
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json(res, 400, { error: '邮箱格式不正确 / Invalid email' });
        if (password.length < 6) return json(res, 400, { error: '密码至少 6 位 / Password needs 6+ chars' });
        if (db.users.find((u) => u.email === email)) return json(res, 409, { error: '邮箱已注册 / Already registered' });
        const rec = db.codes[email + ':register'];
        if (!devCodeMatches(code)) {
          if (!rec || rec.exp < Date.now()) return json(res, 400, { error: '验证码已失效，请重新获取 / Code expired' });
          if (rec.tries >= 5) return json(res, 429, { error: '尝试次数过多 / Too many attempts' });
          if (rec.code !== code) { rec.tries += 1; dbm.save(); return json(res, 400, { error: '验证码错误 / Wrong code' }); }
        }
        delete db.codes[email + ':register'];
        const h = dbm.hashPassword(password);
        const user = {
          id: dbm.id('u_'), email, name, salt: h.salt, hash: h.hash,
          role: db.users.length === 0 ? 'admin' : ((db.settings.adminEmails || []).includes(email) ? 'admin' : 'user'),
          createdAt: new Date().toISOString(), banned: false
        };
        db.users.push(user);
        const token = newSession(user);
        dbm.save();
        return json(res, 200, { token, user: publicUser(user) });
      }

      if (p === '/api/auth/login' && req.method === 'POST') {
        const b = await readJson(req);
        const email = String(b.email || '').trim().toLowerCase();
        const password = String(b.password || '');
        const user = db.users.find((u) => u.email === email);
        if (!user || !dbm.checkPassword(password, user.salt, user.hash)) return json(res, 401, { error: '邮箱或密码不正确 / Wrong email or password' });
        if (user.banned) return json(res, 403, { error: '账号已被停用 / Account suspended' });
        const token = newSession(user);
        return json(res, 200, { token, user: publicUser(user) });
      }

      if (p === '/api/auth/reset' && req.method === 'POST') {
        const b = await readJson(req);
        const email = String(b.email || '').trim().toLowerCase();
        const code = String(b.code || '').trim();
        const password = String(b.password || '');
        if (password.length < 6) return json(res, 400, { error: '密码至少 6 位 / Password needs 6+ chars' });
        const user = db.users.find((u) => u.email === email);
        if (!user) return json(res, 404, { error: '邮箱不存在 / Email not found' });
        const rec = db.codes[email + ':reset'];
        if (!devCodeMatches(code)) {
          if (!rec || rec.exp < Date.now()) return json(res, 400, { error: '验证码已失效 / Code expired' });
          if (rec.code !== code) { rec.tries += 1; dbm.save(); return json(res, 400, { error: '验证码错误 / Wrong code' }); }
        }
        delete db.codes[email + ':reset'];
        const h = dbm.hashPassword(password);
        user.salt = h.salt; user.hash = h.hash;
        Object.keys(db.sessions).forEach((k) => { if (db.sessions[k].userId === user.id) delete db.sessions[k]; });
        dbm.save();
        return json(res, 200, { ok: true });
      }

      if (p === '/api/me') {
        const me = userByToken(req);
        if (!me) return json(res, 401, { error: '未登录 / Not signed in' });
        return json(res, 200, { user: publicUser(me) });
      }

      if (p === '/api/me' && req.method === 'POST') {
        const me = userByToken(req);
        if (!me) return json(res, 401, { error: '未登录 / Not signed in' });
        const b = await readJson(req);
        if (typeof b.name === 'string') {
          const name = b.name.trim().slice(0, 24);
          if (name) me.name = name;
        }
        if (typeof b.bio === 'string') me.bio = b.bio.trim().slice(0, 200);
        if (typeof b.avatar === 'string') {
          const url = b.avatar.trim().slice(0, 300);
          if (!url || /^\/files\/[\w.\-]+$/.test(url) || /^https?:\/\//.test(url)) me.avatar = url;
        }
        me.updatedAt = new Date().toISOString();
        dbm.save();
        return json(res, 200, { ok: true, user: publicUser(me) });
      }

      if (p === '/api/auth/logout' && req.method === 'POST') {
        const h = req.headers.authorization || '';
        if (h.startsWith('Bearer ')) { delete db.sessions[h.slice(7)]; dbm.save(); }
        return json(res, 200, { ok: true });
      }

      if (p === '/api/apps') {
        const list = await allApps();
        const filtered = filterSort(list.map(decorate), q);
        const page = Math.max(1, Number(q.get('page') || 1));
        const size = Math.min(300, Number(q.get('size') || 24));
        const start = (page - 1) * size;
        return json(res, 200, { total: filtered.length, page, items: filtered.slice(start, start + size).map(slim) });
      }

      if (p.startsWith('/api/apps/')) {
        const id = decodeURIComponent(p.slice('/api/apps/'.length));
        if (q.get('sub') === 'reviews') {
          const list = db.reviews.filter((r) => r.appId === id && r.status === 'approved')
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 50)
            .map((r) => ({ id: r.id, name: r.name, rating: r.rating, text: r.text, media: r.media || [], createdAt: r.createdAt }));
          return json(res, 200, { items: list, rating: ratingOf(id) });
        }
        let app = null;
        if (id.startsWith('gh:')) app = await gh.appDetail(id).catch(() => null);
        else if (id.startsWith('store:')) app = STORE_APPS.find((a) => a.id === id) || null;
        else if (id.startsWith('custom:')) app = customApps(BASE).find((a) => a.id === id) || db.catalog.find((c) => c.id === id) || null;
        else app = db.catalog.find((c) => c.id === id) || null;
        if (!app) return json(res, 404, { error: '应用不存在 / App not found' });
        const full = decorate(app);
        const me = userByToken(req);
        const mine = me ? db.reviews.find((x) => x.appId === id && x.userId === me.id) : null;
        return json(res, 200, {
          app: {
            id: full.id, type: full.type, name: full.name, developer: full.developer, description: full.description,
            icon: full.icon || '', color: full.color || '#FFB300', platform: full.platform || [], version: full.version,
            category: full.category || '', packageName: full.packageName || '', stars: full.stars, forks: full.forks,
            openIssues: full.openIssues, language: full.language, license: full.license, tags: full.tags || [],
            homepage: full.homepage || '', updatedAt: full.updatedAt, createdAt: full.createdAt,
            sourceUrl: full.sourceUrl || '', storeUrl: full.storeUrl || '', readme: full.readme || '',
            releases: full.releases || null, downloadUrl: full.downloadUrl || '', size: full.size || 0,
            changelog: full.changelog || '', rating: full.rating, featured: !!full.featured, shots: full.shots || [],
            adult: !!full.adult
          },
          myReview: mine ? { id: mine.id, rating: mine.rating, text: mine.text, media: mine.media || [], status: mine.status, createdAt: mine.createdAt } : null
        });
      }

      if (p === '/api/reviews' && req.method === 'POST') {
        const me = userByToken(req);
        if (!me) return json(res, 401, { error: '请先登录 / Sign in first' });
        const b = await readJson(req);
        const appId = String(b.appId || '');
        const rating = Math.round(Number(b.rating || 0));
        const text = String(b.text || '').trim().slice(0, 1200);
        if (!appId) return json(res, 400, { error: '缺少应用 ID / Missing appId' });
        if (rating < 1 || rating > 5) return json(res, 400, { error: '请选择 1-5 星评分 / Pick 1-5 stars' });
        if (text.length < 2) return json(res, 400, { error: '评论内容太短 / Too short' });
        if (limited('review:' + me.id, 20000)) return json(res, 429, { error: '评论太频繁 / Too frequent' });
        const verdict = moderate({ rating, text });
        const media = Array.isArray(b.media) ? b.media.slice(0, 4).map((m) => ({
          type: m && m.type === 'video' ? 'video' : 'image',
          url: String((m && m.url) || ''),
          name: String((m && m.name) || '').slice(0, 80)
        })).filter((m) => /^\/files\/[\w.\-]+$/.test(m.url)) : [];
        const payload = {
          appId, userId: me.id, name: me.name, rating, text, media, status: verdict.status,
          modReason: verdict.reason, modNotes: verdict.notes, createdAt: new Date().toISOString(), ip: clientIp(req)
        };
        const existing = db.reviews.find((r) => r.appId === appId && r.userId === me.id);
        if (existing) Object.assign(existing, payload, { id: existing.id, updatedAt: new Date().toISOString() });
        else db.reviews.push(Object.assign({ id: dbm.id('r_') }, payload));
        dbm.save();
        const msg = verdict.status === 'approved' ? '评论已发布 / Review published'
          : verdict.status === 'pending' ? '评论已提交审核，通过后显示 / Submitted for review'
            : '评论未通过自动审核：' + verdict.reason;
        return json(res, 200, { ok: true, status: verdict.status, message: msg });
      }

      if (p === '/api/updates') {
        let items = [];
        try { items = JSON.parse(q.get('items') || '[]'); } catch (e) {}
        if (!Array.isArray(items)) items = [];
        const ghUpdates = await gh.checkUpdates(items.filter((i) => i && String(i.id || '').startsWith('gh:'))
          .map((i) => ({ id: i.id, version: i.version, platform: i.platform })));
        const local = [];
        for (const it of items) {
          const id = String(it.id || '');
          if (!id.startsWith('custom:') && !id.startsWith('store:')) continue;
          const app = customApps(BASE).find((a) => a.id === id) || db.catalog.find((c) => c.id === id);
          if (!app || !app.version) continue;
          local.push({
            id, name: app.name, current: it.version || '', latest: app.version,
            hasUpdate: gh.compareVersion(app.version, it.version) > 0,
            downloadUrl: app.downloadUrl || '', notes: app.changelog || '', sourceUrl: ''
          });
        }
        return json(res, 200, { updates: ghUpdates.concat(local), client: db.settings.clientVersion });
      }

      if (p === '/api/proxy') return handleProxy(req, res, q);

      /* 品牌图标缓存代理：把远端图标落到本机，避免客户端直连外网被墙 */
      if (p === '/api/icon') return serveIcon(res, q.get('u') || '');

      /* 安装包下载代理：返回附件流，浏览器 / 客户端都能显示进度 */
      if (p === '/api/dl') return serveDownload(res, q.get('u') || '', q.get('name') || '');

      /* 商店应用图标：抓官方图标并本地缓存 */
      if (p === '/api/store/icon') return serveStoreIcon(res, q.get('id') || '');

      /* 商店应用 APK 直链解析：抓官方下载页里的 .apk，直接下载而不经商店 */
      if (p === '/api/store/apk') {
        const id = q.get('id') || '';
        const links = await resolveStoreApk(id);
        return json(res, 200, { id, links, proxy: '/api/store/download?id=' + encodeURIComponent(id) });
      }

      /* 商店应用安装包直连下载：服务端穿透 CDN 挑战后把真包流式转给客户端 */
      if (p === '/api/store/download') return serveStoreApkDownload(req, res, q.get('id') || '');

      /* 批量版本检测：POST /api/store/versions { items:[{packageName,name}] } */
      if (p === '/api/store/versions' && req.method === 'POST') {
        const b = await readJson(req);
        const items = (Array.isArray(b.items) ? b.items : []).slice(0, 120)
          .map((x) => ({ packageName: String(x.packageName || '').trim(), name: String(x.name || '').trim() }))
          .filter((x) => /^[A-Za-z][\w.]*\.[\w.]+$/.test(x.packageName));
        const out = [];
        const queue = items.slice();
        const worker = async () => {
          while (queue.length) {
            const it = queue.shift();
            let data = null;
            try { data = await resolveVersion(it.packageName, it.name); } catch (e) {}
            out.push(data
              ? Object.assign({ packageName: it.packageName, found: true }, data)
              : { packageName: it.packageName, found: false, version: '' });
          }
        };
        await Promise.all(new Array(Math.min(6, Math.max(1, items.length))).fill(0).map(worker));
        return json(res, 200, { items: out, count: out.length });
      }

      /* 评论附件上传（图片 / 视频），需要登录 */
      if (p === '/api/media' && (req.method === 'PUT' || req.method === 'POST')) {
        const me = userByToken(req);
        if (!me) return json(res, 401, { error: '请先登录 / Sign in first' });
        const name = String(q.get('name') || 'media.bin').replace(/[^\w.\-\u4e00-\u9fa5]/g, '_');
        const buf = await readBody(req, 40 * 1024 * 1024);
        if (!buf || !buf.length) return json(res, 400, { error: '空文件 / Empty file' });
        const file = path.join(UP_DIR, Date.now() + '-' + crypto.randomBytes(3).toString('hex') + '-' + name);
        fs.writeFileSync(file, buf);
        const type = /\.(mp4|mov|webm|mkv|avi)$/i.test(name) ? 'video' : 'image';
        return json(res, 200, { ok: true, url: '/files/' + path.basename(file), size: buf.length, type });
      }

      if (p.startsWith('/api/admin/')) {
        const me = userByToken(req);
        if (!me) return json(res, 401, { error: '未登录 / Not signed in' });
        if (!dbm.isAdmin(me)) return json(res, 403, { error: '需要管理员权限 / Admin only' });

        if (p === '/api/admin/overview') {
          return json(res, 200, {
            users: db.users.length, reviews: db.reviews.length,
            pending: db.reviews.filter((r) => r.status === 'pending').length,
            catalog: db.catalog.length, visits: db.stats.visits || 0, downloads: db.stats.downloads || 0,
            mail: { user: db.settings.mail.user, configured: !!(db.settings.mail.user && db.settings.mail.pass) },
            githubToken: !!gh.token(), clientVersion: db.settings.clientVersion
          });
        }
        if (p === '/api/admin/pending') {
          return json(res, 200, {
            items: db.reviews.filter((r) => r.status === 'pending' || r.status === 'rejected')
              .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 100)
          });
        }
        if (p === '/api/admin/reviews') {
          return json(res, 200, { items: db.reviews.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 200) });
        }
        if (p === '/api/admin/moderate' && req.method === 'POST') {
          const b = await readJson(req);
          const r = db.reviews.find((x) => x.id === b.reviewId);
          if (!r) return json(res, 404, { error: '评论不存在 / Review not found' });
          if (b.action === 'approve') r.status = 'approved';
          else if (b.action === 'reject') r.status = 'rejected';
          else if (b.action === 'delete') { db.reviews = db.reviews.filter((x) => x.id !== r.id); dbm.save(); return json(res, 200, { ok: true }); }
          else return json(res, 400, { error: '未知操作 / Unknown action' });
          r.modBy = me.email; r.modAt = new Date().toISOString(); r.modNote = String(b.note || '');
          dbm.save();
          return json(res, 200, { ok: true, status: r.status });
        }
        if (p === '/api/admin/catalog' && req.method === 'POST') {
          const b = await readJson(req);
          const name = String(b.name || '').trim();
          if (!name) return json(res, 400, { error: '请填写应用名称 / Name required' });
          const entry = {
            id: b.id && String(b.id).startsWith('custom:') ? String(b.id) : 'custom:' + crypto.randomBytes(4).toString('hex'),
            type: 'custom', name, developer: String(b.developer || me.name).slice(0, 40),
            description: String(b.description || '').slice(0, 600), category: String(b.category || '工具'),
            color: String(b.color || '#FFB300'), platform: Array.isArray(b.platform) ? b.platform : ['android'],
            version: String(b.version || '1.0.0'), downloadUrl: String(b.downloadUrl || ''), size: Number(b.size || 0),
            packageName: String(b.packageName || ''), changelog: String(b.changelog || ''),
            sourceUrl: String(b.sourceUrl || ''), icon: String(b.icon || ''), featured: !!b.featured,
            createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), createdBy: me.email
          };
          const idx = db.catalog.findIndex((c) => c.id === entry.id);
          if (idx >= 0) db.catalog[idx] = Object.assign(db.catalog[idx], entry);
          else db.catalog.push(entry);
          dbm.save();
          return json(res, 200, { ok: true, app: entry });
        }
        if (p.startsWith('/api/admin/catalog/') && req.method === 'DELETE') {
          const id = decodeURIComponent(p.slice('/api/admin/catalog/'.length));
          db.catalog = db.catalog.filter((c) => c.id !== id);
          dbm.save();
          return json(res, 200, { ok: true });
        }
        if (p === '/api/admin/upload' && req.method === 'PUT') {
          const name = String(q.get('name') || 'upload.bin').replace(/[^\w.\-\u4e00-\u9fa5]/g, '_');
          const buf = await readBody(req, 400 * 1024 * 1024);
          const file = path.join(UP_DIR, Date.now() + '-' + name);
          fs.writeFileSync(file, buf);
          return json(res, 200, { ok: true, url: '/files/' + path.basename(file), size: buf.length });
        }
        if (p === '/api/admin/users') {
          return json(res, 200, {
            items: db.users.map((u) => ({
              id: u.id, email: u.email, name: u.name, role: u.role, admin: dbm.isAdmin(u),
              banned: !!u.banned, createdAt: u.createdAt, reviews: db.reviews.filter((r) => r.userId === u.id).length
            }))
          });
        }
        if (p === '/api/admin/users/ban' && req.method === 'POST') {
          const b = await readJson(req);
          const u = db.users.find((x) => x.id === b.userId);
          if (!u) return json(res, 404, { error: '用户不存在 / User not found' });
          u.banned = !!b.banned;
          if (u.banned) Object.keys(db.sessions).forEach((k) => { if (db.sessions[k].userId === u.id) delete db.sessions[k]; });
          dbm.save();
          return json(res, 200, { ok: true, banned: u.banned });
        }
        if (p === '/api/admin/settings') {
          const m = db.settings.mail || {};
          return json(res, 200, {
            mail: { user: m.user || '', host: m.host || 'smtp.163.com', port: m.port || 465, configured: !!(m.user && m.pass) },
            clientVersion: db.settings.clientVersion,
            devCode: Object.assign({ enabled: false, code: '666666' }, db.settings.devCode || {}),
            adminEmails: db.settings.adminEmails || [],
            githubToken: db.settings.githubToken ? '***' : ''
          });
        }
        if (p === '/api/admin/settings' && req.method === 'POST') {
          const b = await readJson(req);
          if (b.mail) {
            db.settings.mail = Object.assign({}, db.settings.mail, {
              user: String(b.mail.user || db.settings.mail.user),
              pass: b.mail.pass ? String(b.mail.pass) : db.settings.mail.pass,
              host: String(b.mail.host || db.settings.mail.host),
              port: Number(b.mail.port || db.settings.mail.port),
              from: String(b.mail.from || db.settings.mail.from)
            });
          }
          if (b.clientVersion) db.settings.clientVersion = Object.assign({}, db.settings.clientVersion, b.clientVersion);
          if (b.githubToken !== undefined) db.settings.githubToken = String(b.githubToken || '');
          if (b.adminEmails) db.settings.adminEmails = (b.adminEmails || []).map((e) => String(e).toLowerCase());
          if (b.devCode) {
            const cur = db.settings.devCode || { enabled: false, code: '666666' };
            db.settings.devCode = {
              enabled: !!b.devCode.enabled,
              code: String(b.devCode.code || cur.code || '666666').trim().slice(0, 8) || '666666'
            };
          }
          dbm.save();
          return json(res, 200, { ok: true });
        }
        if (p === '/api/admin/mail-test' && req.method === 'POST') {
          const b = await readJson(req);
          const to = String(b.to || db.settings.mail.user);
          const r = await mail.sendMail(to, 'Your verification code — 邮件测试',
            '<div style="font-size:15px;line-height:1.8;color:#3A3226">这是一封 SMTP 测试邮件，说明 163 邮箱发送通道正常。<br/>This is a test email — SMTP works.</div>');
          return json(res, r.ok ? 200 : 502, r);
        }
        if (p === '/api/admin/refresh' && req.method === 'POST') {
          await gh.allApps({ force: true }).catch(() => {});
          return json(res, 200, { ok: true });
        }
      }
      return json(res, 404, { error: 'unknown api' });
    }

    if (p.startsWith('/downloads/')) {
      const f = safeJoin(DL_DIR, p.slice('/downloads/'.length));
      if (!f) return json(res, 400, { error: 'bad path' });
      db.stats.downloads = (db.stats.downloads || 0) + 1; dbm.save();
      return serveFile(res, f, { 'Content-Disposition': 'attachment' });
    }
    if (p.startsWith('/shots/')) {
      const f = safeJoin(SHOT_DIR, p.slice('/shots/'.length));
      if (!f) return json(res, 400, { error: 'bad path' });
      return serveFile(res, f, { 'Cache-Control': 'public,max-age=86400' });
    }
    if (p.startsWith('/files/')) {
      const f = safeJoin(UP_DIR, p.slice('/files/'.length));
      if (!f) return json(res, 400, { error: 'bad path' });
      db.stats.downloads = (db.stats.downloads || 0) + 1; dbm.save();
      return serveFile(res, f);
    }

    const rel = p === '/' ? 'index.html' : decodeURIComponent(p.slice(1));
    let file = safeJoin(WEB_DIR, rel);
    if (!file) return json(res, 400, { error: 'bad path' });
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(WEB_DIR, 'index.html');
    return serveFile(res, file);
  } catch (e) {
    console.error('[server]', e);
    return json(res, 500, { error: 'server error: ' + e.message });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[git-app-store] 监听 0.0.0.0:${PORT}  公网: ${BASE}`);
  gh.warmup();
});

process.on('uncaughtException', (e) => console.error('[uncaught]', e));
process.on('unhandledRejection', (e) => console.error('[rejection]', e));
setInterval(() => { try { dbm.saveNow(); } catch (e) {} }, 30000);
