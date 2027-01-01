/* ===================== Git App-Store · 外壳 / 路由 / 内置浏览器 ===================== */

const NAV = [
  { key: 'home', label: '首页', icon: 'home' },
  { key: 'search', label: '搜索', icon: 'search' },
  { key: 'library', label: '收藏', icon: 'favorite' },
  { key: 'settings', label: '设置', icon: 'settings' }
];

const TITLES = {
  home: 'Git App-Store', search: '搜索', library: '收藏', settings: '设置',
  account: '我的账号', auth: '登录', admin: '管理后台', about: '关于', app: '应用详情'
};

function currentRoute() {
  const raw = (location.hash || '#/home').replace(/^#\/?/, '');
  const [pathPart, queryPart] = raw.split('?');
  const segs = pathPart.split('/').filter(Boolean);
  const query = {};
  if (queryPart) {
    new URLSearchParams(queryPart).forEach((v, k) => { query[k] = v; });
  }
  const name = segs[0] || 'home';
  const rest = segs.slice(1).map((x) => decodeURIComponent(x));
  return { name, id: rest.join('/'), query };
}

function go(hash) {
  if (location.hash === hash) { render(); return; }
  location.hash = hash;
}

/* ---------------- 导航条（bottomNav + navRail） ---------------- */
function renderNav(active) {
  const bn = $('#bottomnav');
  const rail = $('#railTabs');
  const navHtml = NAV.map((n) => `
    <button class="bnav__tab ${n.key === active ? 'active' : ''}" data-nav="${n.key}" aria-label="${n.label}">
      <span class="bnav__ind">${icon(n.icon, '', n.key === active)}</span>
      <span class="bnav__label">${n.label}</span>
    </button>`).join('');
  if (bn) bn.innerHTML = navHtml;
  if (rail) {
    rail.innerHTML = NAV.map((n) => `
      <button class="rail__tab ${n.key === active ? 'active' : ''}" data-nav="${n.key}" title="${n.label}" aria-label="${n.label}">
        ${icon(n.icon, '', n.key === active)}
      </button>`).join('');
  }
  const foot = $('#railFoot');
  if (foot) {
    foot.innerHTML = `<button class="iconbtn" data-nav="account" title="账号">${icon('account_circle', '', !!state.me)}</button>`;
  }
  $$('[data-nav]').forEach((b) => {
    b.onclick = () => {
      const k = b.dataset.nav;
      if (k === 'account') { go(state.me ? '#/account' : '#/auth'); return; }
      go('#/' + k);
    };
  });
}

/* ---------------- 顶部应用栏（filled：menu + 标题 + more_vert） ---------------- */
function renderTopbar(route) {
  const nav = $('#navBtn');
  const more = $('#moreBtn');
  const title = $('#topbarTitle');
  nav.innerHTML = icon(route.name === 'app' ? 'arrow_back' : 'menu', '', route.name === 'app');
  more.innerHTML = icon('more_vert');
  title.textContent = route.name === 'auth' ? TITLES.auth : TITLES[route.name] || 'Git App-Store';

  nav.onclick = () => {
    if (route.name === 'app') { history.back(); return; }
    openMenu(nav, [
      { icon: 'home', label: '首页', onClick: () => go('#/home') },
      { icon: 'search', label: '搜索应用', onClick: () => go('#/search') },
      { icon: 'favorite', label: '收藏与更新', onClick: () => go('#/library') },
      { icon: 'settings', label: '设置', onClick: () => go('#/settings') },
      { sep: true },
      { icon: 'account_circle', label: state.me ? '我的账号' : '登录 / 注册', onClick: () => go(state.me ? '#/account' : '#/auth') },
      { icon: 'admin_panel_settings', label: '管理后台', onClick: () => go('#/admin') },
      { sep: true },
      { icon: 'desktop_windows', label: '下载 Windows 电脑版', onClick: () => startDownload(DL.win) },
      { icon: 'phone_android', label: '下载 Android 手机版', onClick: () => startDownload(DL.apk) }
    ], 'left');
  };

  more.onclick = () => {
    const items = [
      { icon: 'desktop_windows', label: '下载 Windows 电脑版', onClick: () => startDownload(DL.win) },
      { icon: 'phone_android', label: '下载 Android 手机版', onClick: () => startDownload(DL.apk) },
      { sep: true },
      { icon: 'system_update', label: '检查软件更新', onClick: () => checkClientUpdate(false) },
      { icon: 'refresh', label: '刷新当前页面', onClick: () => render() },
      { sep: true },
      { icon: 'dark_mode', label: '切换深浅色', onClick: () => {
        const cur = document.documentElement.getAttribute('data-theme');
        applyTheme(cur === 'dark' ? 'light' : 'dark');
        toast('已切换到' + (cur === 'dark' ? '浅色' : '深色') + '模式');
      } },
      { icon: 'code', label: '开源地址', onClick: () => openBrowser('https://github.com/sam-reza/Github-Store') },
      { icon: 'help', label: '关于 Git App-Store', onClick: () => go('#/about') }
    ];
    if (state.me) items.push({ icon: 'logout', label: '退出登录', onClick: async () => {
      try { await apiAuth.logout(); } catch (e) {}
      state.token = ''; state.me = null; lsSet(LS.token, '');
      toast('已退出登录'); go('#/settings');
    } });
    openMenu(more, items);
  };
}

/* ---------------- 路由渲染 ---------------- */
let rendering = false;
let lastRouteName = '';
async function render() {
  if (rendering) return;
  rendering = true;
  closeMenu();
  closeSheet();
  try {
    const route = currentRoute();
    renderNav(route.name);
    renderTopbar(route);
    const root = $('#view');
    root.innerHTML = `<div class="page">${skeletonList(3, 96)}</div>`;
    root.scrollTop = 0;
    window.scrollTo({ top: 0 });

    let view;
    if (route.name === 'home') view = await viewHome(route);
    else if (route.name === 'search') view = await viewSearch(route);
    else if (route.name === 'library') view = await viewLibrary(route);
    else if (route.name === 'settings') view = await viewSettings(route);
    else if (route.name === 'app') view = await viewDetail(route);
    else if (route.name === 'auth') view = viewAuth(route.id || 'login');
    else if (route.name === 'account') view = await viewAccount(route);
    else if (route.name === 'admin') view = await viewAdmin(route);
    else if (route.name === 'about') view = await viewAbout(route);
    else view = await viewHome(route);

    root.innerHTML = view.html;
    const nav = route.name === 'app' && lastRouteName !== 'app' ? 'push'
      : lastRouteName === 'app' && route.name !== 'app' ? 'pop' : 'fade';
    lastRouteName = route.name;
    root.classList.remove('fade-in', 'nav-push', 'nav-pop');
    void root.offsetWidth;
    root.classList.add(nav === 'push' ? 'nav-push' : nav === 'pop' ? 'nav-pop' : 'fade-in');
    if (view.mount) await view.mount(root);
  } catch (e) {
    console.error('[render]', e);
    $('#view').innerHTML = `<div class="page">${emptyHtml('error', '页面加载失败', e.message, `<button class="btn btn--tonal" onclick="location.reload()">重新加载</button>`)}</div>`;
  } finally {
    rendering = false;
  }
}

/* ---------------- 关于页 ---------------- */
async function viewAbout() {
  return {
    html: `
    <div class="page">
      <div class="hero">
        <div class="hero__title">Git App-Store</div>
        <div class="hero__sup">Material 3 Expressive 风格的开放应用商店：GitHub 开源应用、手机商店应用与自制应用统一浏览、下载、评分与更新。</div>
        <div class="row row--wrap" style="gap:8px">
          <span class="chip chip--static">Apache-2.0</span>
          <span class="chip chip--static">Android</span>
          <span class="chip chip--static">Windows</span>
          <span class="chip chip--static">Web</span>
        </div>
      </div>
      <div class="box">
        <div class="bold">功能对照</div>
        <dl class="kv">
          <dt>更新检测</dt><dd>客户端版本 + 已安装应用版本比对</dd>
          <dt>评分评论</dt><dd>1-5 星评分、评论自动审核 + 人工复核</dd>
          <dt>应用来源</dt><dd>GitHub 开源 / 手机商店 / 自制应用</dd>
          <dt>开源地址</dt><dd>应用内浏览器打开，支持电脑版与长按复制</dd>
          <dt>账号</dt><dd>邮箱验证码（163 SMTP），标题 Your verification code</dd>
        </dl>
        <div class="divider"></div>
        <div class="row row--wrap" style="gap:8px">
          <button class="btn btn--filled btn--sm" data-act="repo">${icon('code', 'ms--18')}打开开源地址</button>
          <button class="btn btn--tonal btn--sm" data-act="check">${icon('system_update', 'ms--18')}检查更新</button>
        </div>
      </div>
      <div class="box box--outline">
        <div class="bold">服务器</div>
        <div class="url-line" data-copyurl>${esc(SERVER)}</div>
        <p class="tiny muted">长按地址可复制。客户端连不上时可在安卓端弹窗里修改服务器地址。</p>
      </div>
    </div>`,
    mount(root) {
      $('[data-act="repo"]', root).onclick = () => openBrowser('https://github.com/sam-reza/Github-Store');
      $('[data-act="check"]', root).onclick = () => checkClientUpdate(false);
      const u = $('[data-copyurl]', root);
      if (u) bindLongPress(u, () => SERVER);
    }
  };
}

/* ============================ 内置浏览器 ============================ */
let browserState = { url: '', desktop: false };
function proxyOf(url, desktop) {
  return '/api/proxy?url=' + encodeURIComponent(url) + '&mode=' + (desktop ? 'desktop' : 'mobile');
}

function openBrowser(url) {
  if (!url) { toast('没有可打开的链接'); return; }
  if (!/^https?:/i.test(url)) url = 'https://' + url;
  const layer = $('#browserLayer');
  layer.hidden = false;
  document.body.classList.add('lock');
  browserState = { url, desktop: false };
  layer.innerHTML = `
    <div class="browser">
      <div class="browser__bar">
        <button class="iconbtn" data-b="back" title="关闭">${icon('arrow_back')}</button>
        <div class="browser__url" id="bUrl" title="长按复制链接">
          ${icon('lock', 'ms--18')}<span id="bUrlText">${esc(url)}</span>
        </div>
        <button class="iconbtn" data-b="menu" title="更多">${icon('more_vert')}</button>
      </div>
      <div class="wlin wlin--indeterminate" id="bProg"><div class="wlin__track"></div><div class="wlin__ind"></div></div>
      <div class="browser__frame-wrap" id="bWrap">
        <iframe class="browser__frame" id="bFrame" referrerpolicy="no-referrer"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
          src="${attr(proxyOf(url, false))}"></iframe>
      </div>
    </div>`;
  const urlBox = $('#bUrl', layer);
  bindLongPress(urlBox, () => browserState.url);
  $('[data-b="back"]', layer).onclick = closeBrowser;
  $('[data-b="menu"]', layer).onclick = (e) => {
    openMenu(e.currentTarget, [
      { icon: 'desktop_windows', label: browserState.desktop ? '访问手机版' : '访问电脑版', onClick: () => setDesktop(!browserState.desktop) },
      { icon: 'refresh', label: '刷新页面', onClick: () => reloadFrame() },
      { icon: 'content_copy', label: '复制链接', onClick: () => copyText(browserState.url).then((ok) => toast(ok ? '链接已复制' : '复制失败')) },
      { icon: 'open_in_new', label: '在系统浏览器打开', onClick: () => openExternal(browserState.url) },
      { sep: true },
      { icon: 'close', label: '关闭内置浏览器', onClick: closeBrowser }
    ]);
  };
  const frame = $('#bFrame', layer);
  frame.addEventListener('load', () => { const p = $('#bProg'); if (p) p.hidden = true; });
  applyFrameMode();
}

function reloadFrame() {
  const frame = $('#bFrame');
  if (!frame) return;
  const prog = $('#bProg');
  if (prog) prog.hidden = false;
  frame.src = proxyOf(browserState.url, browserState.desktop) + '&t=' + Date.now();
}

function setDesktop(on) {
  browserState.desktop = !!on;
  const frame = $('#bFrame');
  if (frame) frame.src = proxyOf(browserState.url, browserState.desktop);
  applyFrameMode();
  toast(browserState.desktop ? '已切换到电脑版' : '已切换到手机版');
}

function applyFrameMode() {
  const wrap = $('#bWrap');
  const frame = $('#bFrame');
  if (!wrap || !frame) return;
  const w = wrap.clientWidth || window.innerWidth;
  if (browserState.desktop) {
    const scale = Math.min(1, w / 1280);
    frame.style.width = '1280px';
    frame.style.height = Math.max(600, (wrap.clientHeight || 700) / (scale || 1)) + 'px';
    frame.style.transform = 'scale(' + scale + ')';
    frame.style.transformOrigin = 'top left';
    frame.style.position = 'absolute';
    frame.style.left = '0';
    frame.style.top = '0';
  } else {
    frame.style.width = '100%';
    frame.style.height = '100%';
    frame.style.transform = 'none';
    frame.style.position = 'absolute';
    frame.style.left = '0';
    frame.style.top = '0';
  }
}

function closeBrowser() {
  const layer = $('#browserLayer');
  layer.hidden = true;
  layer.innerHTML = '';
  document.body.classList.remove('lock');
  browserState.url = '';
}

window.addEventListener('message', (e) => {
  const d = e.data;
  if (!d || typeof d !== 'object') return;
  if (d.type === 'gas-nav' && d.url) {
    browserState.url = d.url;
    const t = $('#bUrlText');
    if (t) t.textContent = d.url;
  }
});
window.addEventListener('resize', () => { const l = $('#browserLayer'); if (l && !l.hidden) applyFrameMode(); });

/* ============================ 桌面端标题栏 ============================ */
function wireTitlebar() {
  const tb = $('#titlebar');
  if (!window.desktopBridge) return;
  document.body.classList.add('desktop');
  tb.hidden = false;
  $$('[data-win]', tb).forEach((b) => {
    b.onclick = () => {
      const act = b.dataset.win;
      try {
        if (desktopBridge.win) desktopBridge.win(act);
        else if (act === 'close') window.close();
      } catch (e) {}
    };
  });
  if (desktopBridge.isMaximized) {
    try {
      Promise.resolve(desktopBridge.isMaximized()).then((m) => document.body.classList.toggle('maximized', !!m)).catch(() => {});
    } catch (e) {}
  }
}

/* ============================ 启动 ============================ */
async function boot() {
  applyTheme(lsGet(LS.theme, 'auto'));
  if (state.settings.zoom) document.documentElement.style.fontSize = (14 + (state.settings.zoom - 40) * 0.1) + 'px';
  wireTitlebar();
  const sl = document.querySelector('.splash__logo');
  if (sl) sl.innerHTML = logoMark();
  const rl = document.querySelector('.rail__logo');
  if (rl) rl.innerHTML = logoMark();
  const tb = document.querySelector('.titlebar__brand');
  if (tb) tb.innerHTML = '<span class="titlebar__mark">' + logoMark() + '</span>Git App-Store';

  const pctEl = $('#splashPct');
  const barEl = $('#splashBar');
  const tipEl = $('#splashTip');
  /* 首屏用规格里的 loadingIndicator（48 / filled） */
  const stopSplashLdi = loadingIndicator($('#splashLdi'));

  let p = 0;
  const tips = ['正在连接服务器…', '正在加载应用索引…', '正在检查软件更新…', '马上就好…'];
  const timer = setInterval(() => {
    p = Math.min(96, p + Math.random() * 9 + 3);
    if (pctEl) pctEl.textContent = Math.round(p);
    setWavy(barEl, p);
    if (tipEl) tipEl.textContent = tips[Math.min(tips.length - 1, Math.floor(p / 26))];
  }, 130);

  try { state.meta = await apiApps.meta(); } catch (e) { console.warn('[meta]', e.message); }
  if (state.token) {
    try { const r = await apiAuth.me(); state.me = r.user; } catch (e) { state.token = ''; lsSet(LS.token, ''); }
  }
  if (state.settings.autoupdate) Promise.resolve().then(() => checkClientUpdate(true)).catch(() => {});

  clearInterval(timer);
  if (pctEl) pctEl.textContent = '100';
  setWavy(barEl, 100);
  if (tipEl) tipEl.textContent = '准备完成';
  $('#app').hidden = false;
  await render();
  setTimeout(() => {
    stopSplashLdi();
    const sp = $('#splash');
    sp.classList.add('hide');
    setTimeout(() => { sp.hidden = true; }, 520);
  }, 320);
}

window.addEventListener('hashchange', render);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!$('#menuLayer').hidden) { closeMenu(); return; }
    if (!$('#sheetLayer').hidden) { closeSheet(); return; }
    if (!$('#browserLayer').hidden) { closeBrowser(); return; }
    if (!$('#dialogLayer').hidden) { $('#dialogLayer').hidden = true; $('#dialogLayer').innerHTML = ''; }
  }
});
document.addEventListener('DOMContentLoaded', boot);
