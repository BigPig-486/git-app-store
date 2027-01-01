/* ===================== Git App-Store · API 与本地状态 ===================== */

const SERVER = (location.origin || '').replace(/\/$/, '');
const LS = {
  token: 'gas.token', theme: 'gas.theme', fav: 'gas.fav', inst: 'gas.installed',
  follow: 'gas.follows', notify: 'gas.notify', autoupdate: 'gas.autoupdate', zoom: 'gas.zoom'
};

function lsGet(key, def) {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return def;
    return JSON.parse(raw);
  } catch (e) { return def; }
}
function lsSet(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
}

const state = {
  token: lsGet(LS.token, ''),
  me: null,
  meta: null,
  favs: lsGet(LS.fav, []),
  installed: lsGet(LS.inst, {}),
  follows: lsGet(LS.follow, []),
  settings: {
    notify: lsGet(LS.notify, true),
    autoupdate: lsGet(LS.autoupdate, true),
    zoom: lsGet(LS.zoom, 40)
  },
  updates: [],
  cache: {}
};

function platform() {
  if (window.AndroidBridge && AndroidBridge.getPlatform) return AndroidBridge.getPlatform() || 'android';
  if (window.desktopBridge) return 'windows';
  return 'web';
}
function clientVersion() {
  try {
    if (window.desktopBridge && desktopBridge.version) return desktopBridge.version;
    if (window.AndroidBridge && AndroidBridge.getVersion) return AndroidBridge.getVersion();
  } catch (e) {}
  return '1.0.0';
}

async function api(path, opts) {
  const o = Object.assign({ method: 'GET', headers: {} }, opts || {});
  o.headers = Object.assign({}, o.headers);
  if (state.token) o.headers['Authorization'] = 'Bearer ' + state.token;
  if (o.body && typeof o.body !== 'string') {
    o.headers['Content-Type'] = 'application/json';
    o.body = JSON.stringify(o.body);
  }
  const res = await fetch(SERVER + path, o);
  let data = null;
  const text = await res.text();
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = { error: text }; }
  if (!res.ok) {
    const err = new Error((data && data.error) || ('HTTP ' + res.status));
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

const apiAuth = {
  sendCode: (email, purpose) => api('/api/auth/send-code', { method: 'POST', body: { email, purpose } }),
  register: (b) => api('/api/auth/register', { method: 'POST', body: b }),
  login: (b) => api('/api/auth/login', { method: 'POST', body: b }),
  reset: (b) => api('/api/auth/reset', { method: 'POST', body: b }),
  logout: () => api('/api/auth/logout', { method: 'POST' }),
  me: () => api('/api/me')
};

const apiApps = {
  meta: () => api('/api/meta'),
  list: (params) => {
    const q = new URLSearchParams(params || {});
    return api('/api/apps?' + q.toString());
  },
  detail: (id) => api('/api/apps/' + encodeURIComponent(id)),
  reviews: (id) => api('/api/apps/' + encodeURIComponent(id) + '?sub=reviews'),
  review: (b) => api('/api/reviews', { method: 'POST', body: b }),
  updates: (items) => api('/api/updates?items=' + encodeURIComponent(JSON.stringify(items || []))),
  storeApk: (id) => api('/api/store/apk?id=' + encodeURIComponent(id))
};

/* 评论附件上传：图片 / 视频（≤ 40MB） */
async function uploadMedia(file) {
  const res = await fetch(SERVER + '/api/media?name=' + encodeURIComponent(file.name || 'media'), {
    method: 'PUT',
    headers: state.token ? { Authorization: 'Bearer ' + state.token } : {},
    body: file
  });
  const j = await res.json().catch(() => ({ error: '上传失败' }));
  if (!res.ok) throw new Error(j.error || ('HTTP ' + res.status));
  return j;
}

const apiAdmin = {
  overview: () => api('/api/admin/overview'),
  pending: () => api('/api/admin/pending'),
  reviews: () => api('/api/admin/reviews'),
  moderate: (reviewId, action, note) => api('/api/admin/moderate', { method: 'POST', body: { reviewId, action, note } }),
  saveApp: (b) => api('/api/admin/catalog', { method: 'POST', body: b }),
  delApp: (id) => api('/api/admin/catalog/' + encodeURIComponent(id), { method: 'DELETE' }),
  users: () => api('/api/admin/users'),
  ban: (userId, banned) => api('/api/admin/users/ban', { method: 'POST', body: { userId, banned } }),
  settings: (b) => api('/api/admin/settings', { method: 'POST', body: b }),
  mailTest: (to) => api('/api/admin/mail-test', { method: 'POST', body: { to } }),
  refresh: () => api('/api/admin/refresh', { method: 'POST' })
};

/* ---------------- 本地收藏 / 关注 / 已安装 ---------------- */
function isFav(id) { return state.favs.indexOf(id) >= 0; }
function toggleFav(id) {
  const i = state.favs.indexOf(id);
  if (i >= 0) state.favs.splice(i, 1); else state.favs.push(id);
  lsSet(LS.fav, state.favs);
  return i < 0;
}
function isFollowing(dev) { return !!dev && state.follows.indexOf(dev) >= 0; }
function toggleFollow(dev) {
  if (!dev) return false;
  const i = state.follows.indexOf(dev);
  if (i >= 0) state.follows.splice(i, 1); else state.follows.push(dev);
  lsSet(LS.follow, state.follows);
  return i < 0;
}
function installedOf(id) { return state.installed[id] || null; }
function markInstalled(id, version) {
  state.installed[id] = { version: version || '', at: new Date().toISOString() };
  lsSet(LS.inst, state.installed);
}

/* ---------------- 版本比较（与后端一致） ---------------- */
function cmpVersion(a, b) {
  const pa = String(a || '0').replace(/^v/i, '').split(/[.\-+]/).map((x) => parseInt(x, 10) || 0);
  const pb = String(b || '0').replace(/^v/i, '').split(/[.\-+]/).map((x) => parseInt(x, 10) || 0);
  const n = Math.max(pa.length, pb.length);
  for (let i = 0; i < n; i++) {
    const x = pa[i] || 0, y = pb[i] || 0;
    if (x > y) return 1;
    if (x < y) return -1;
  }
  return 0;
}

/* ---------------- 客户端版本自检（检测软件更新） ---------------- */
async function checkClientUpdate(silent) {
  try {
    const r = await api('/api/client/version');
    const v = (r && r.version) || {};
    const cur = clientVersion();
    const latest = platform() === 'android' ? v.android : platform() === 'web' ? v.web : v.desktop;
    if (!latest) return null;
    if (cmpVersion(latest, cur) > 0) {
      const info = { latest, current: cur, platform: platform() };
      if (!silent) {
        dialog({
          icon: 'system_update',
          title: '发现新版本',
          sup: `当前 ${cur} → 最新 ${latest}。是否需要前往更新？`,
          okLabel: '立即更新',
          cancelLabel: '稍后'
        }).then((ok) => { if (ok) go('#/settings'); });
      }
      return info;
    }
    if (!silent) toast('已是最新版本 ' + cur);
    return null;
  } catch (e) {
    if (!silent) toast('检查更新失败：' + e.message);
    return null;
  }
}
