/* ===================== Git App-Store · 页面视图 =====================
   每个视图返回 { html, mount(root) }，由 app.js 的 router 渲染
   ================================================================== */

const HOME_TABS = [
  { key: 'featured', label: '推荐', icon: 'auto_awesome' },
  { key: 'following', label: '关注', icon: 'person' },
  { key: 'popular', label: '热门', icon: 'local_fire_department' },
  { key: 'new', label: '最新', icon: 'new_releases' },
  { key: 'saved', label: '已保存', icon: 'bookmark' }
];
const PLATFORMS = [
  { key: 'all', label: '全部平台' },
  { key: 'android', label: 'Android' },
  { key: 'windows', label: 'Windows' },
  { key: 'macos', label: 'macOS' },
  { key: 'linux', label: 'Linux' },
  { key: 'ios', label: 'iOS' }
];
const TYPES = [
  { key: 'all', label: '全部来源' },
  { key: 'github', label: 'GitHub 开源' },
  { key: 'store', label: '手机商店' },
  { key: 'custom', label: '自制应用' }
];

function typeBadge(app) {
  if (app.type === 'github') return 'GitHub 开源';
  if (app.type === 'store') return '手机商店';
  return '自制应用';
}
function platformText(app) {
  const p = app.platform || [];
  const map = { android: 'Android', windows: 'Windows', macos: 'macOS', linux: 'Linux', ios: 'iOS', web: 'Web' };
  return p.map((x) => map[x] || x).join(' · ') || '—';
}

/* ---------------- 卡片（tonal / 横向 list 两种） ---------------- */
function appRowHtml(app) {
  const rating = app.rating && app.rating.count ? app.rating.avg.toFixed(1) : '';
  return `<button class="card card--h" data-app="${attr(app.id)}">
    ${appIconHtml(app)}
    <div class="card__body">
      <div class="card__title"><span>${esc(app.name)}</span>
        ${isFav(app.id) ? `<span class="ms fill" style="font-size:16px;color:var(--primary)">${ICON_CP.bookmark}</span>` : ''}</div>
      <div class="card__sup">${esc(app.description || '—')}</div>
      <div class="card__meta">
        <span>${icon('sell', 'ms--18')}${esc(typeBadge(app))}</span>
        ${rating ? `<span>${icon('star', 'ms--18 fill')}${rating}</span>` : ''}
        ${app.version ? `<span>v${esc(app.version)}</span>` : ''}
      </div>
    </div>
    <span class="li__trail">${icon('chevron_right')}</span>
  </button>`;
}

function appCardHtml(app) {
  return `<button class="card" data-app="${attr(app.id)}">
    <div class="row">
      ${appIconHtml(app, 'sm')}
      <div class="card__body">
        <div class="card__title"><span>${esc(app.name)}</span></div>
        <div class="tiny muted">${esc(app.developer || typeBadge(app))}</div>
      </div>
      ${icon('chevron_right', '', false)}
    </div>
    <div class="card__sup">${esc(app.description || '—')}</div>
    <div class="card__meta">
      <span>${icon('sell', 'ms--18')}${esc(typeBadge(app))}</span>
      ${app.rating && app.rating.count ? `<span>${icon('star', 'ms--18 fill')}${app.rating.avg.toFixed(1)}（${app.rating.count}）</span>` : '<span class="muted">暂无评分</span>'}
      ${app.stars ? `<span>${icon('star', 'ms--18')}${fmtNum(app.stars)}</span>` : ''}
    </div>
  </button>`;
}

function carouselHtml(items) {
  return `<div class="carousel">${items.map((app) => `
    <button class="carousel__item" data-app="${attr(app.id)}">
      <div class="carousel__top">${appIconHtml(app, 'sm')}
        <div class="card__body"><div class="carousel__name">${esc(app.name)}</div>
        <div class="tiny" style="opacity:.78">${esc(app.developer || '')}</div></div></div>
      <div class="carousel__sup">${esc((app.description || '').slice(0, 52))}…</div>
    </button>`).join('')}</div>`;
}

/* ============================ 首页 ============================ */
async function viewHome(ctx) {
  const tab = (ctx.query && ctx.query.tab) || 'featured';
  const html = `
  <div class="page">
    <section class="hero">
      <div class="col" style="gap:6px">
        <div class="hero__title">发现好用又开源的 App</div>
        <div class="hero__sup">GitHub 开源应用、手机商店应用、自制应用，一个商店全都有。支持更新检测、评分评论与内置浏览器。</div>
      </div>
      <div class="hero__stats">
        <div class="hero__stat"><b id="stApps">—</b><span>在架应用</span></div>
        <div class="hero__stat"><b id="stUsers">—</b><span>注册用户</span></div>
        <div class="hero__stat"><b id="stReviews">—</b><span>评分评论</span></div>
      </div>
      <div class="hero__actions">
        <span class="split split--cta" id="dlSplit">
          <button class="split__main" data-act="dl-main">${icon('download')}<span>下载 Git App-Store</span></button>
          <button class="split__more" data-act="dl-more" aria-label="选择下载版本">${icon('expand_more')}</button>
        </span>
        <button class="btn btn--tonal" data-act="goto-search">${icon('search')}<span>搜索应用</span></button>
      </div>
    </section>

    <div class="searchbar" data-searchbar>
      ${icon('search')}
      <input type="search" placeholder="搜索应用、开发者、包名…" aria-label="搜索" />
      <button class="searchbar__act" data-act="mic" title="语音搜索">${icon('mic')}</button>
    </div>

    <div class="tabs" id="homeTabs">
      ${HOME_TABS.map((t) => `<button class="tabs__tab ${t.key === tab ? 'active' : ''}" data-tab="${t.key}">
        ${t.icon ? icon(t.icon, 'ms--18') : ''}<span>${t.label}</span></button>`).join('')}
    </div>

    <div id="homeBody">${skeletonList(3, 92)}</div>
  </div>`;

  return {
    html,
    async mount(root) {
      const bar = $('[data-searchbar]', root);
      const input = $('input', bar);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') go('#/search?q=' + encodeURIComponent(input.value.trim()));
      });
      $('[data-act="mic"]', bar).onclick = () => startVoiceSearch((text) => go('#/search?q=' + encodeURIComponent(text)));
      $('[data-act="goto-search"]', root).onclick = () => go('#/search');
const dlMain = $('[data-act="dl-main"]', root);
      const dlMore = $('[data-act="dl-more"]', root);
      const dlItems = [
        { icon: 'desktop_windows', label: '下载 Windows 版（.exe 安装包）', onClick: () => startDownload(DL.win) },
        { icon: 'phone_android', label: '下载 Android 版（.apk）', onClick: () => startDownload(DL.apk) }
      ];
      if (dlMain) dlMain.onclick = () => openMenu(dlMain, dlItems, 'left');
      if (dlMore) dlMore.onclick = () => openMenu(dlMore, dlItems);
      $$('#homeTabs .tabs__tab', root).forEach((b) => {
        b.onclick = () => go('#/home?tab=' + b.dataset.tab);
      });

      try {
        const meta = state.meta || await apiApps.meta();
        state.meta = meta;
        const all = await apiApps.list({ tab: 'featured', size: 60 });
        const stat = (sel, val) => {
          const b = $(sel, root); if (!b) return;
          b.textContent = fmtNum(val || 0);
          const box = b.closest('.hero__stat');
          if (box) box.style.display = val ? '' : 'none';
        };
        stat('#stApps', all.total || 0);
        stat('#stUsers', meta.users || 0);
        stat('#stReviews', meta.reviews || 0);
      } catch (e) { /* 忽略统计失败 */ }

      await renderHomeTab(root, tab);
      bindAppLinks(root);
    }
  };
}

async function renderHomeTab(root, tab) {
  const body = $('#homeBody', root);
  if (!body) return;
  try {
    if (tab === 'following') {
      if (!state.follows.length) {
        body.innerHTML = emptyHtml('person', '还没有关注任何开发者',
          '在应用详情页点击「关注开发者」，他们的新版本会出现在这里。',
          `<button class="btn btn--tonal btn--sm" data-act="goto-featured">去看看推荐</button>`);
        const b = $('[data-act="goto-featured"]', body);
        if (b) b.onclick = () => go('#/home?tab=featured');
        return;
      }
      const r = await apiApps.list({ tab: 'new', size: 60 });
      const items = (r.items || []).filter((a) => state.follows.indexOf(a.developer) >= 0);
      body.innerHTML = items.length
        ? `<div class="grid">${items.map(appCardHtml).join('')}</div>`
        : emptyHtml('person', '关注的开发者暂无新应用', '换个开发者试试，或浏览推荐里的应用。');
      return;
    }
    if (tab === 'saved') {
      if (!state.favs.length) {
        body.innerHTML = emptyHtml('bookmark', '还没有收藏任何应用',
          '在应用详情页点击收藏图标，随时回到这里查看。',
          `<button class="btn btn--tonal btn--sm" data-act="goto-featured">去逛逛</button>`);
        const b = $('[data-act="goto-featured"]', body);
        if (b) b.onclick = () => go('#/home?tab=featured');
        return;
      }
      const all = await apiApps.list({ tab: 'featured', size: 60 });
      const favItems = (all.items || []).filter((a) => isFav(a.id));
      const missing = state.favs.filter((id) => !favItems.some((a) => a.id === id));
      let extra = [];
      for (const id of missing.slice(0, 8)) {
        try { const d = await apiApps.detail(id); if (d && d.app) extra.push(d.app); } catch (e) {}
      }
      const items = favItems.concat(extra);
      body.innerHTML = `<div class="grid">${items.map(appCardHtml).join('')}</div>`;
      return;
    }
    const r = await apiApps.list({ tab, size: 12 });
    const items = r.items || [];
    let head = '';
    if (tab === 'featured' && items.length) {
      head = `<div class="section"><div class="section__head"><div class="section__title">精选推荐</div>
        <span class="section__more" data-act="all-new">查看最新${icon('chevron_right', 'ms--18')}</span></div>
        ${carouselHtml(items.slice(0, 6))}</div>`;
    }
    body.innerHTML = head + (items.length
      ? `<div class="grid">${items.map(appCardHtml).join('')}</div>`
      : emptyHtml('search', '没有找到应用', '试试切换分类或搜索其他关键词。'));
    const more = $('[data-act="all-new"]', body);
    if (more) more.onclick = () => go('#/home?tab=new');
  } catch (e) {
    body.innerHTML = emptyHtml('error', '加载失败', e.message,
      `<button class="btn btn--tonal btn--sm" data-act="retry">重试</button>`);
    const b = $('[data-act="retry"]', body);
    if (b) b.onclick = () => renderHomeTab(root, tab);
  }
}

/* ============================ 搜索 ============================ */
async function viewSearch(ctx) {
  const q = (ctx.query && ctx.query.q) || '';
  const platform = (ctx.query && ctx.query.platform) || 'all';
  const type = (ctx.query && ctx.query.type) || 'all';
  const html = `
  <div class="page">
    <div class="searchbar" data-searchbar>
      ${icon('search')}
      <input type="search" value="${attr(q)}" placeholder="搜索应用、开发者、包名…" aria-label="搜索" />
      <button class="searchbar__act" data-act="mic" title="语音搜索">${icon('mic')}</button>
    </div>
    <div class="row row--wrap" style="gap:10px">
      <div class="select" style="max-width:180px">${icon('devices')}
        <select id="fPlatform">${PLATFORMS.map((p) => `<option value="${p.key}" ${p.key === platform ? 'selected' : ''}>${p.label}</option>`).join('')}</select>
        ${icon('expand_more')}
      </div>
      <div class="select" style="max-width:180px">${icon('sell')}
        <select id="fType">${TYPES.map((p) => `<option value="${p.key}" ${p.key === type ? 'selected' : ''}>${p.label}</option>`).join('')}</select>
        ${icon('expand_more')}
      </div>
    </div>
    <div class="chip-row">
      ${['开源', '工具', '影音', '系统', '安全', '笔记', '下载', '远程'].map((k) => `<button class="chip" data-kw="${attr(k)}">${icon('search', 'ms--18')}${k}</button>`).join('')}
    </div>
    <div id="searchBody">${skeletonList(4, 78)}</div>
  </div>`;
  return {
    html,
    async mount(root) {
      const input = $('[data-searchbar] input', root);
      const doSearch = () => {
        const val = input.value.trim();
        go('#/search?q=' + encodeURIComponent(val) + '&platform=' + $('#fPlatform', root).value + '&type=' + $('#fType', root).value);
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSearch(); });
      $('[data-act="mic"]', root).onclick = () => startVoiceSearch((text) => { input.value = text; doSearch(); });
      $('#fPlatform', root).onchange = doSearch;
      $('#fType', root).onchange = doSearch;
      $$('[data-kw]', root).forEach((b) => b.onclick = () => go('#/search?q=' + encodeURIComponent(b.dataset.kw)));
      await runSearch(root, q, platform, type);
      bindAppLinks(root);
    }
  };
}

async function runSearch(root, q, platform, type) {
  const body = $('#searchBody', root);
  body.innerHTML = skeletonList(4, 78);
  try {
    const r = await apiApps.list({ q, platform, type, size: 40, tab: 'popular' });
    const items = r.items || [];
    if (!items.length) {
      body.innerHTML = emptyHtml('search', q ? `没有找到「${q}」` : '没有找到应用', '换个关键词，或清空筛选条件再试。');
      return;
    }
    body.innerHTML = `<div class="section__head"><div class="section__title">${q ? '搜索结果' : '全部应用'}</div>
      <span class="small muted">共 ${r.total} 个</span></div>
      <div class="grid">${items.map(appCardHtml).join('')}</div>`;
    bindAppLinks(body);
  } catch (e) {
    body.innerHTML = emptyHtml('error', '搜索失败', e.message);
  }
}

/* ============================ 收藏 / 更新 ============================ */
async function viewLibrary() {
  const html = `
  <div class="page">
    <div class="section__head"><div class="section__title">我的收藏与更新</div></div>
    <div class="box box--low" id="updBox">
      <div class="row row--between"><div class="bold">软件更新</div>
        <button class="btn btn--tonal btn--sm" data-act="check">${icon('refresh', 'ms--18')}检查更新</button></div>
      <div class="tiny muted">自动比对 GitHub 最新 Release 与自建应用的版本号。</div>
      <div id="updList" class="list"></div>
    </div>
    <div class="section"><div class="section__head"><div class="section__title">收藏的应用（<span id="favCount">${state.favs.length}</span>）</div></div>
      <div id="favList">${skeletonList(2, 78)}</div></div>
  </div>`;
  return {
    html,
    async mount(root) {
      $('[data-act="check"]', root).onclick = () => checkMyUpdates();
      const favList = $('#favList', root);
      if (!state.favs.length) {
        favList.innerHTML = emptyHtml('bookmark', '还没有收藏', '去详情页点一下收藏图标吧。');
      } else {
        const all = await apiApps.list({ tab: 'featured', size: 60 }).catch(() => ({ items: [] }));
        const items = (all.items || []).filter((a) => isFav(a.id));
        favList.innerHTML = items.length ? `<div class="grid">${items.map(appCardHtml).join('')}</div>`
          : emptyHtml('bookmark', '收藏的应用暂未取到', '刷新页面再试一次。');
        bindAppLinks(favList);
      }
      renderUpdates(root, $('#updList', root));
      bindAppLinks(root);
    }
  };
}

function renderUpdates(root, box) {
  if (!box) return;
  const list = state.updates || [];
  if (!list.length) {
    box.innerHTML = `<div class="tiny muted">暂无更新。点「检查更新」按本地已安装版本比对一次。</div>`;
    return;
  }
  box.innerHTML = list.map((u) => `
    <div class="mod-item">
      <div class="mod-item__head">
        <span class="li__lead" style="width:32px;height:32px">${icon(u.hasUpdate ? 'system_update' : 'check_circle', 'ms--18')}</span>
        <span class="bold">${esc(u.name || u.id)}</span>
        <span class="status-pill ${u.hasUpdate ? 'status-pill--pending' : 'status-pill--approved'}">${u.hasUpdate ? '有新版本' : '已是最新'}</span>
        <span class="tiny muted">${esc(u.current || '—')} → ${esc(u.latest || '—')}</span>
      </div>
      ${u.notes ? `<div class="mod-item__text">${esc(String(u.notes).slice(0, 180))}</div>` : ''}
      ${u.hasUpdate && u.downloadUrl ? `<div class="mod-item__acts">
        <button class="btn btn--filled btn--sm" data-dl="${attr(u.downloadUrl)}" data-app="${attr(u.id)}">${icon('download', 'ms--18')}下载更新</button>
        ${u.sourceUrl ? `<button class="btn btn--text btn--sm" data-src="${attr(u.sourceUrl)}">${icon('open_in_new', 'ms--18')}查看源码</button>` : ''}
      </div>` : ''}
    </div>`).join('');
  $$('[data-dl]', box).forEach((b) => b.onclick = () => downloadFile(b.dataset.dl, b.dataset.app));
  $$('[data-src]', box).forEach((b) => b.onclick = () => openBrowser(b.dataset.src));
}

async function checkMyUpdates() {
  const items = Object.keys(state.installed).map((id) => ({ id, version: (state.installed[id] || {}).version }));
  if (!items.length) { toast('还没有安装记录，先在应用详情里点安装/下载'); return; }
  toast('正在检查更新…');
  try {
    const r = await apiApps.updates(items);
    state.updates = (r.updates || []).filter((u) => u.hasUpdate);
    if (state.updates.length) toast(`发现 ${state.updates.length} 个可用更新`);
    else toast('全部都是最新版本');
    if (location.hash.indexOf('#/library') === 0) renderUpdates(null, $('#updList'));
    const cu = await checkClientUpdate(true);
    if (cu && !state.updates.length) toast(`客户端有新版本 ${cu.latest}`);
  } catch (e) { toast('检查更新失败：' + e.message); }
}

/* ============================ 详情 ============================ */
async function viewDetail(ctx) {
  const id = ctx.id;
  const tab = (ctx.query && ctx.query.tab) || 'intro';
  let detail;
  try { detail = await apiApps.detail(id); } catch (e) {
    return { html: `<div class="page">${emptyHtml('error', '应用不存在', e.message, `<button class="btn btn--tonal" data-act="back">返回</button>`)}</div>`,
      mount(root) { const b = $('[data-act="back"]', root); if (b) b.onclick = () => history.back(); } };
  }
  const app = detail.app;
  const tabDefs = [
    { key: 'intro', label: '简介' },
    { key: 'readme', label: 'README' },
    { key: 'reviews', label: '评论' },
    { key: 'source', label: '源码' },
    { key: 'releases', label: '版本' }
  ];
  const fav = isFav(app.id);
  const inst = installedOf(app.id);
  const html = `
  <div class="detail">
    <div class="detail__head">
      ${appIconHtml(app, 'lg')}
      <div class="detail__meta">
        <div class="detail__name">${esc(app.name)}</div>
        <div class="detail__dev">${esc(app.developer || '未知开发者')} · ${esc(typeBadge(app))}</div>
        <div class="detail__chips">
          <span class="chip chip--static">v${esc(app.version || '—')}</span>
          <span class="chip chip--static">${esc(platformText(app))}</span>
          ${app.category ? `<span class="chip chip--static">${esc(app.category)}</span>` : ''}
        </div>
      </div>
    </div>

    <div class="detail__rate">
      ${starsHtml(app.rating && app.rating.count ? app.rating.avg : 0)}
      <span>${app.rating && app.rating.count ? app.rating.avg.toFixed(1) + '（' + app.rating.count + ' 条评分）' : '暂无评分'}</span>
      <span class="muted">·</span><span class="muted">${esc(app.language || '')}</span>
    </div>

    <div class="detail__actions">
      <button class="btn btn--filled btn--lg" data-act="install">${icon('download')}
        <span>${inst ? '已安装 ' + (inst.version || '') : (app.downloadUrl ? '下载安装' : '查看安装方式')}</span></button>
      <button class="iconbtn iconbtn--tonal ${fav ? 'active' : ''}" data-act="fav" title="收藏">
        ${icon('bookmark', '', fav)}</button>
      <button class="iconbtn" data-act="share" title="分享">${icon('share')}</button>
      <button class="btn btn--outlined btn--sm" data-act="follow">
        ${icon('person', 'ms--18')}${isFollowing(app.developer) ? '已关注' : '关注开发者'}</button>
    </div>

    <div class="shots" id="shots">
      ${(app.shots || []).length
        ? app.shots.map((s, i) => `<button class="shot" data-shot="${attr(s)}"><img src="${attr(s)}" alt="截图 ${i + 1}" loading="lazy" /></button>`).join('')
        : [1, 2, 3].map((i) => `<div class="shot shot--blank" aria-label="暂无截图"><span class="tiny muted">暂无截图</span></div>`).join('')}
    </div>

    <div class="tabs" id="detailTabs">
      ${tabDefs.map((t) => `<button class="tabs__tab ${t.key === tab ? 'active' : ''}" data-tab="${t.key}">${t.label}</button>`).join('')}
    </div>
    <div id="detailBody" class="detail__tab-content"></div>
  </div>`;

  return {
    html,
    mount(root) {
      $$('#detailTabs .tabs__tab', root).forEach((b) => {
        b.onclick = () => go('#/app/' + encodeURIComponent(app.id) + '?tab=' + b.dataset.tab);
      });
      $('[data-act="fav"]', root).onclick = (e) => {
        const on = toggleFav(app.id);
        e.currentTarget.classList.toggle('active', on);
        toast(on ? '已加入收藏' : '已取消收藏', '撤销', () => {
          toggleFav(app.id);
          go('#/app/' + encodeURIComponent(app.id));
        });
      };
      $('[data-act="share"]', root).onclick = async () => {
        const url = SERVER + '/#/app/' + encodeURIComponent(app.id);
        if (navigator.share) { try { await navigator.share({ title: app.name, url }); return; } catch (e) {} }
        const ok = await copyText(url);
        toast(ok ? '链接已复制，可发给朋友' : '复制失败');
      };
      $('[data-act="follow"]', root).onclick = (e) => {
        const on = toggleFollow(app.developer);
        toast(on ? '已关注 ' + app.developer : '已取消关注');
        e.currentTarget.innerHTML = `${icon('person', 'ms--18')}${on ? '已关注' : '关注开发者'}`;
      };
      $('[data-act="install"]', root).onclick = () => installApp(app);
      $$('[data-shot]', root).forEach((b) => b.onclick = () => {
        const layer = $('#dialogLayer');
        layer.innerHTML = `<div class="dialog" style="width:min(92vw,760px);padding:12px">
          <img src="${attr(b.dataset.shot)}" style="width:100%;border-radius:var(--r-l)" alt="应用截图" />
          <div class="dialog__actions"><button class="btn btn--text" data-close>关闭</button></div></div>`;
        layer.hidden = false;
        $('[data-close]', layer).onclick = () => { layer.hidden = true; layer.innerHTML = ''; };
      });
      renderDetailTab(root, app, detail.myReview, tab);
    }
  };
}

async function renderDetailTab(root, app, myReview, tab) {
  const body = $('#detailBody', root);
  if (!body) return;
  body.innerHTML = skeletonList(2, 70);
  if (tab === 'intro') {
    const isOpen = app.type === 'github' || /MIT|GPL|Apache|BSD|MPL|AGPL|LGPL|Unlicense|Zlib/i.test(app.license || '');
    body.innerHTML = `
      <div class="box box--intro">
        ${isOpen ? `<div class="seal"><span class="seal__zh">开源</span><span class="seal__en">OPEN&nbsp;SOURCE</span></div>` : ''}
        <p class="prose">${esc(app.description || '暂无简介')}</p>
        <div class="divider"></div>
        <dl class="kv">
          <dt>包名 / 标识</dt><dd>${esc(app.packageName || app.id)}</dd>
          <dt>来源</dt><dd>${esc(typeBadge(app))}</dd>
          <dt>平台</dt><dd>${esc(platformText(app))}</dd>
          <dt>版本</dt><dd>${esc(app.version || '—')}</dd>
          ${app.size ? `<dt>大小</dt><dd>${bytes(app.size)}</dd>` : ''}
          <dt>许可协议</dt><dd>${esc(app.license || '—')}</dd>
          ${app.stars ? `<dt>GitHub Star</dt><dd>${fmtNum(app.stars)} · Fork ${fmtNum(app.forks || 0)}</dd>` : ''}
          ${app.homepage ? `<dt>主页</dt><dd class="wrap-any">${esc(app.homepage)}</dd>` : ''}
          <dt>最近更新</dt><dd>${fmtDate(app.updatedAt)}</dd>
        </dl>
        ${(app.tags || []).length ? `<div class="chip-row">${app.tags.map((t) => `<span class="chip chip--static">#${esc(t)}</span>`).join('')}</div>` : ''}
      </div>
      ${app.changelog ? `<div class="box box--outline"><div class="bold">更新日志</div><p class="prose">${esc(plainMd(app.changelog))}</p></div>` : ''}
      ${app.sourceUrl ? `<div class="box box--low">
        <div class="row row--between"><div class="bold">开源地址</div><span class="tiny muted">长按复制</span></div>
        <div class="url-line" data-copyurl>${esc(app.sourceUrl)}</div>
        <div class="row row--wrap" style="gap:8px">
          <button class="btn btn--tonal btn--sm" data-act="inapp">${icon('open_in_browser', 'ms--18')}在应用内打开</button>
          <button class="btn btn--text btn--sm" data-act="copy">${icon('content_copy', 'ms--18')}复制链接</button>
        </div>
      </div>` : ''}
    `;
    const urlNode = $('[data-copyurl]', body);
    if (urlNode) bindLongPress(urlNode, () => app.sourceUrl);
    const inApp = $('[data-act="inapp"]', body);
    if (inApp) inApp.onclick = () => openBrowser(app.sourceUrl);
    const cp = $('[data-act="copy"]', body);
    if (cp) cp.onclick = () => copyText(app.sourceUrl).then((ok) => toast(ok ? '链接已复制' : '复制失败'));
    return;
  }
  if (tab === 'readme') {
    body.innerHTML = `<div class="box"><div class="prose">${renderMarkdown(app.readme)}</div></div>`;
    return;
  }
  if (tab === 'source') {
    if (!app.sourceUrl) { body.innerHTML = emptyHtml('link_off', '这个应用没有开源地址', '手机商店应用或自制应用通常不提供源码仓库。'); return; }
    body.innerHTML = `
      <div class="box">
        <div class="row row--between"><div class="bold">GitHub 仓库</div>
          <span class="chip chip--static">${icon('code', 'ms--18')}开源</span></div>
        <div class="url-line" data-copyurl>${esc(app.sourceUrl)}</div>
        <p class="tiny muted">在应用内打开会启动内置浏览器，右上角「⋮」可切换「访问电脑版」，顶部地址栏长按即可复制。</p>
        <div class="row row--wrap" style="gap:8px">
          <button class="btn btn--filled btn--sm" data-act="inapp">${icon('open_in_browser', 'ms--18')}在应用内打开</button>
          <button class="btn btn--outlined btn--sm" data-act="copy">${icon('content_copy', 'ms--18')}复制链接</button>
          <button class="btn btn--text btn--sm" data-act="ext">${icon('open_in_new', 'ms--18')}系统浏览器</button>
        </div>
      </div>`;
    const urlNode = $('[data-copyurl]', body);
    if (urlNode) bindLongPress(urlNode, () => app.sourceUrl);
    $('[data-act="inapp"]', body).onclick = () => openBrowser(app.sourceUrl);
    $('[data-act="copy"]', body).onclick = () => copyText(app.sourceUrl).then((ok) => toast(ok ? '链接已复制' : '复制失败'));
    $('[data-act="ext"]', body).onclick = () => openExternal(app.sourceUrl);
    return;
  }
  if (tab === 'releases') {
    const rels = Array.isArray(app.releases) ? app.releases : [];
    if (app.type !== 'github') {
      body.innerHTML = `<div class="box">
        <div class="row row--between"><div class="bold">历史版本</div>
          <button class="btn btn--tonal btn--sm" data-act="oldver">${icon('history', 'ms--18')}查找历史版本</button></div>
        <p class="tiny muted">商店类应用的历史安装包需要到官方渠道获取；点上面的按钮可以列出可用于下载的旧版本链接。</p>
        <div class="list" id="oldList"></div>
      </div>`;
      const oldBtn = $('[data-act="oldver"]', body);
      oldBtn.onclick = () => resolveOldVersions(app, body);
      return;
    }
    if (!rels.length) { body.innerHTML = emptyHtml('inventory_2', '没有可下载的发布包', '该项目可能只提供源码，可前往源码页查看。'); return; }
    body.innerHTML = `<div class="list">${rels.map((r, idx) => {
      const assets = (r.assets && r.assets.length) ? r.assets : (r.downloadUrl ? [{ name: r.assetName || r.tag, size: r.size, downloadUrl: r.downloadUrl, platform: 'all' }] : []);
      return `<div class="mod-item">
        <div class="mod-item__head">
          <span class="li__lead" style="width:34px;height:34px">${icon(idx === 0 ? 'new_releases' : 'history', 'ms--18')}</span>
          <span class="bold">${esc(r.tag || r.name || '版本')}</span>
          ${idx === 0 ? '<span class="status-pill status-pill--approved">最新</span>' : ''}
          <span class="tiny muted">${fmtDate(r.publishedAt)}</span>
        </div>
        ${r.assets && r.assets.length ? `<div class="list">${assets.slice(0, 6).map((a) => `
          <button class="list-item" data-dl="${attr(a.downloadUrl)}">
            <span class="li__lead">${icon(/android/i.test(a.platform) ? 'phone_android' : /windows|linux|macos/i.test(a.platform) ? 'desktop_windows' : 'inventory_2')}</span>
            <span class="li__body"><span class="li__title wrap-any">${esc(a.name)}</span>
              <span class="li__sup">${esc(a.platform || '通用')} · ${bytes(a.size)}</span></span>
            <span class="li__trail">${icon('download')}</span>
          </button>`).join('')}</div>` : `<div class="tiny muted">该版本没有可下载的安装包</div>`}
      </div>`;
    }).join('')}</div>`;
    $$('[data-dl]', body).forEach((b) => b.onclick = () => downloadFile(b.dataset.dl, app.id));
    return;
  }
  /* 评论 */
  try {
    const r = await apiApps.reviews(app.id);
    const rating = r.rating || { avg: 0, count: 0, dist: [0, 0, 0, 0, 0] };
    body.innerHTML = `
      <div class="box">
        <div class="rating-sum">
          <div class="col" style="gap:2px">
            <div class="rating-sum__num">${rating.count ? rating.avg.toFixed(1) : '—'}</div>
            <div class="tiny muted">${rating.count} 条评分</div>
          </div>
          <div class="rating-bars">${ratingBars(rating.dist)}</div>
        </div>
        ${myReview ? `<div class="divider"></div>
          <div class="row row--between"><div class="bold">我的评价</div>
            <span class="status-pill status-pill--${myReview.status}">${myReview.status === 'approved' ? '已发布' : myReview.status === 'pending' ? '待审核' : '未通过'}</span></div>
          <div class="row">${starsHtml(myReview.rating)}</div>
          <div class="mod-item__text">${esc(myReview.text)}</div>` : ''}
        <div class="row row--wrap" style="gap:10px">
          <button class="split" data-act="write">
            <span class="split__main">${icon('send', 'ms--20')}${myReview ? '修改评价' : '写评价'}</span>
            <span class="split__more" data-act="splitmore">${icon('expand_more', 'ms--20')}</span>
          </button>
          <span class="tiny muted">评分 1-5 星 · 评论会经自动审核</span>
        </div>
      </div>
      <div class="list" id="reviewList">
        ${(r.items || []).length ? r.items.map((v) => `
          <div class="review">
            <div class="review__head">${starsHtml(v.rating)}
              <span class="review__name">${esc(v.name || '匿名用户')}</span>
              <span class="review__time">${fmtDate(v.createdAt)}</span></div>
            <div class="review__text">${esc(v.text)}</div>
            ${(v.media || []).length ? `<div class="media-grid">${v.media.map((m) => m.type === 'video'
              ? `<video src="${attr(m.url)}" controls playsinline></video>`
              : `<img src="${attr(m.url)}" alt="评论图片" loading="lazy" />`).join('')}</div>` : ''}
          </div>`).join('') : emptyHtml('comment', '还没有评论', '成为第一个评价这个应用的人。')}
      </div>`;

    const writeBtn = $('[data-act="write"]', body);
    if (writeBtn) writeBtn.onclick = (e) => {
      if (e.target.closest('[data-act="splitmore"]')) return;
      openReviewSheet(app, myReview);
    };
    const more = $('[data-act="splitmore"]', body);
    if (more) more.onclick = (e) => {
      e.stopPropagation();
      openMenu(more, [
        { icon: 'schedule_send', label: '定时发送', onClick: () => toast('评论定时发送需服务端队列，当前版本先保存为草稿') },
        { icon: 'save', label: '保存草稿', onClick: () => { lsSet('gas.draft.' + app.id, $('#sheetLayer textarea') ? '' : ''); toast('草稿已保存到本地'); } },
        { icon: 'share', label: '分享应用', onClick: () => copyText(SERVER + '/#/app/' + encodeURIComponent(app.id)).then((ok) => toast(ok ? '链接已复制' : '复制失败')) }
      ]);
    };
  } catch (e) {
    body.innerHTML = emptyHtml('error', '评论加载失败', e.message);
  }
}

/* ---------------- 写评价（toolbar + camera + split button） ---------------- */
function openReviewSheet(app, myReview) {
  const draft = lsGet('gas.draft.' + app.id, { rating: myReview ? myReview.rating : 5, text: myReview ? myReview.text : '' });
  openSheet({
    title: myReview ? '修改我的评价' : '写评价',
    body: `
      <div class="row row--between">
        <span class="small muted">给「${esc(app.name)}」打分</span>
        <span class="stars stars--lg stars--btn" id="pickStars">${[1, 2, 3, 4, 5].map((i) =>
          `<span class="ms ${i <= draft.rating ? 'fill' : ''}" data-v="${i}">${ICON_CP.star}</span>`).join('')}</span>
      </div>
      <div class="toolbar" id="mdBar">
        <button class="toolbar__btn" data-md="bold" title="加粗">${icon('format_bold')}</button>
        <button class="toolbar__btn" data-md="italic" title="斜体">${icon('format_italic')}</button>
        <button class="toolbar__btn" data-md="under" title="下划线">${icon('format_underlined')}</button>
        <button class="toolbar__btn" data-md="attach" title="插入链接">${icon('attach_file')}</button>
        <button class="toolbar__btn" data-md="cam" title="拍照/取图">${icon('photo_camera')}</button>
      </div>
      <div class="tf tf--textarea ${draft.text ? 'filled' : ''}" id="tfReview">
        <div class="tf__field">
          <textarea class="tf-area" rows="5" maxlength="1200" placeholder=" " id="reviewText">${esc(draft.text || '')}</textarea>
          <label class="tf__label" for="reviewText">说说你的使用体验（至少 2 个字）</label>
        </div>
      </div>
      <div class="media-row" id="mediaRow"></div>
      <div class="row row--wrap" style="gap:8px">
        <label class="btn btn--outlined btn--sm" style="cursor:pointer">${icon('image', 'ms--18')}图片 / 视频
          <input type="file" id="mediaFile" accept="image/*,video/*" multiple hidden /></label>
        <button class="btn btn--text btn--sm" data-act="cam2">${icon('photo_camera', 'ms--18')}拍照</button>
        <span class="tiny muted">最多 4 个，单个 ≤ 40MB</span>
      </div>
      <div class="tiny muted" id="reviewHint">禁止广告与联系方式，违规内容会被自动拦截；通过后即时显示。</div>
      <div class="row row--between" style="margin-top:2px">
        <span class="tiny muted" id="reviewCount">0 / 1200</span>
        <button class="split" id="submitSplit">
          <span class="split__main">${icon('send', 'ms--20')}发送</span>
          <span class="split__more" id="submitMore">${icon('expand_more', 'ms--20')}</span>
        </button>
      </div>`
  });

  let rating = draft.rating || 5;
  const area = $('#reviewText');
  const tf = $('#tfReview');
  const counter = $('#reviewCount');
  const updCount = () => { counter.textContent = area.value.length + ' / 1200'; };
  updCount();
  area.addEventListener('input', () => {
    updCount();
    tf.classList.toggle('filled', !!area.value);
  });
  $$('#pickStars .ms').forEach((s) => {
    s.onclick = () => {
      rating = Number(s.dataset.v);
      $$('#pickStars .ms').forEach((x) => x.classList.toggle('fill', Number(x.dataset.v) <= rating));
    };
  });
  $$('#mdBar .toolbar__btn').forEach((b) => {
    b.onclick = () => {
      const act = b.dataset.md;
      const wrap = (before, after) => {
        const s = area.selectionStart, e2 = area.selectionEnd;
        const sel = area.value.slice(s, e2) || '文字';
        area.value = area.value.slice(0, s) + before + sel + after + area.value.slice(e2);
        area.focus();
        area.setSelectionRange(s + before.length, s + before.length + sel.length);
        tf.classList.add('filled');
        updCount();
      };
      if (act === 'bold') wrap('**', '**');
      else if (act === 'italic') wrap('_', '_');
      else if (act === 'under') wrap('<u>', '</u>');
      else if (act === 'attach') {
        dialog({ icon: 'link', title: '插入链接', body: `<div class="tf"><div class="tf__field"><input id="dlgUrl" placeholder="https://" /></div></div>`, validate: () => {
          const v = $('#dlgUrl', $('#dialogLayer')).value.trim();
          if (!v) return false;
          const s = area.selectionStart;
          area.value = area.value.slice(0, s) + '[链接](' + v + ')' + area.value.slice(s);
          return true;
        } });
      } else if (act === 'cam') openCameraPicker((file) => {
        toast(file ? '已选择截图：' + file.name : '未选择图片');
      });
    };
  });
  const media = [];
  const mediaRow = $('#mediaRow');
  const renderMedia = () => {
    mediaRow.innerHTML = media.map((m, i) => `<div class="media-chip">
      ${m.type === 'video' ? `<video src="${attr(m.url)}" muted></video>` : `<img src="${attr(m.url)}" alt="" />`}
      <button class="media-chip__x" data-rm="${i}">${icon('close', 'ms--18')}</button></div>`).join('');
    $$('[data-rm]', mediaRow).forEach((b) => b.onclick = () => { media.splice(Number(b.dataset.rm), 1); renderMedia(); });
  };
  const addFiles = async (files) => {
    for (const f of files) {
      if (media.length >= 4) { toast('最多 4 个附件'); break; }
      if (f.size > 40 * 1024 * 1024) { toast('单个文件不能超过 40MB'); continue; }
      const item = { type: /^video\//.test(f.type) ? 'video' : 'image', url: '', name: f.name };
      media.push(item); renderMedia();
      try {
        const r = await uploadMedia(f);
        item.url = r.url; item.type = r.type || item.type; renderMedia();
      } catch (e) {
        media.splice(media.indexOf(item), 1); renderMedia();
        toast('上传失败：' + e.message);
      }
    }
  };
  const fileInput = $('#mediaFile');
  if (fileInput) fileInput.onchange = (e) => { addFiles(Array.from(e.target.files || [])); e.target.value = ''; };
  const cam2 = $('#sheetLayer [data-act="cam2"]');
  if (cam2) cam2.onclick = () => openCameraPicker((file) => addFiles([file]));

  const submit = async () => {
    const text2 = area.value.trim();
    if (text2.length < 2) { toast('评论至少 2 个字'); return; }
    try {
      const payloadMedia = media.filter((m) => m.url).map((m) => ({ type: m.type, url: m.url, name: m.name }));
      const r = await apiApps.review({ appId: app.id, rating, text: text2, media: payloadMedia });
      lsSet('gas.draft.' + app.id, { rating, text: text2 });
      closeSheet();
      toast(r.message || '已提交');
      go('#/app/' + encodeURIComponent(app.id) + '?tab=reviews');
    } catch (e) { toast(e.message); }
  };
  $('#submitSplit').onclick = (e) => {
    if (e.target.closest('#submitMore')) return;
    submit();
  };
  $('#submitMore').onclick = (e) => {
    e.stopPropagation();
    openMenu($('#submitMore'), [
      { icon: 'send', label: '立即发送', onClick: submit },
      { icon: 'save', label: '保存草稿', onClick: () => { lsSet('gas.draft.' + app.id, { rating, text: area.value }); toast('草稿已保存'); } },
      { icon: 'share', label: '分享应用', onClick: () => copyText(SERVER + '/#/app/' + encodeURIComponent(app.id)).then((ok) => toast(ok ? '链接已复制' : '复制失败')) }
    ], 'left');
  };
}

/* ---------------- 摄像头 / 图片选择 ---------------- */
function openCameraPicker(onPick) {
  const body = `
    <div class="cam-wrap" id="camWrap">${icon('photo_camera', 'ms--32')}
      <video id="camVideo" autoplay playsinline hidden></video>
    </div>
    <div class="row row--wrap" style="gap:10px">
      <button class="btn btn--tonal btn--sm" data-act="start">${icon('photo_camera', 'ms--18')}开启相机</button>
      <button class="btn btn--filled btn--sm" data-act="shot" disabled>${icon('check', 'ms--18')}拍下</button>
      <label class="btn btn--outlined btn--sm" style="cursor:pointer">${icon('image', 'ms--18')}从相册选择
        <input type="file" accept="image/*" id="camFile" hidden /></label>
    </div>
    <input type="file" accept="image/*" capture="environment" hidden id="camNative" />
    <div class="tiny muted">桌面端会用系统摄像头；移动端优先调用系统相机。</div>`;
  const layer = openSheet({ title: '插入图片', body });
  let stream = null;
  const video = $('#camVideo', layer);
  $('[data-act="start"]', layer).onclick = async () => {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      video.srcObject = stream;
      video.hidden = false;
      $('#camWrap', layer).querySelector('.ms').style.display = 'none';
      $('[data-act="shot"]', layer).disabled = false;
    } catch (e) { toast('无法打开摄像头：' + e.message); }
  };
  $('[data-act="shot"]', layer).onclick = () => {
    const c = document.createElement('canvas');
    c.width = video.videoWidth; c.height = video.videoHeight;
    c.getContext('2d').drawImage(video, 0, 0);
    c.toBlob((blob) => {
      stop();
      closeSheet();
      onPick(new File([blob], 'shot.png', { type: 'image/png' }));
    });
  };
  $('#camFile', layer).onchange = (e) => {
    const f = e.target.files[0];
    if (f) { closeSheet(); onPick(f); }
  };
  function stop() { if (stream) stream.getTracks().forEach((t) => t.stop()); }
  const origClose = closeSheet;
  window.__camStop = stop;
}

/* ---------------- 商店应用历史版本 / 直链解析 ---------------- */
async function resolveOldVersions(app, body) {
  const list = $('#oldList', body);
  list.innerHTML = skeletonList(2, 56);
  try {
    const r = await apiApps.storeApk(app.id);
    const links = r.links || [];
    if (!links.length) {
      list.innerHTML = `<div class="tiny muted">没有解析到官方直链安装包（该应用未在官网公开 .apk 直链）。</div>
        <button class="btn btn--tonal btn--sm" data-act="site">${icon('open_in_browser', 'ms--18')}打开官方下载页</button>`;
      const s = $('[data-act="site"]', list);
      if (s) s.onclick = () => openBrowser(app.storeUrl || app.homepage || '');
      return;
    }
    list.innerHTML = links.map((l) => `
      <button class="list-item" data-dl="${attr(l.url)}">
        <span class="li__lead">${icon('download')}</span>
        <span class="li__body"><span class="li__title wrap-any">${esc(l.name)}</span>
          <span class="li__sup">官方直链 · ${esc(l.from || '')}</span></span>
        <span class="li__trail">${icon('download')}</span>
      </button>`).join('');
    $$('[data-dl]', list).forEach((b) => b.onclick = () => downloadFile(b.dataset.dl, app.id, app.version));
  } catch (e) {
    list.innerHTML = `<div class="tiny muted">解析失败：${esc(e.message)}</div>`;
  }
}

/* ---------------- 安装 / 下载 ---------------- */
function installApp(app) {
  if (String(app.id).indexOf('store:') === 0) return downloadStore(app);
  if (!app.downloadUrl) {
    toast('该应用未提供直接下载，正在打开来源页');
    if (app.storeUrl) openBrowser(app.storeUrl);
    else if (app.sourceUrl) openBrowser(app.sourceUrl);
    return;
  }
  downloadFile(app.downloadUrl, app.id, app.version);
  markInstalled(app.id, app.version);
  toast('已开始下载，安装完成后会记录版本', '撤销', () => {
    delete state.installed[app.id];
    lsSet(LS.inst, state.installed);
  });
}

/* 商店应用：直接下官方 APK 直链，不跳应用商店 */
async function downloadStore(app) {
  toast('正在解析官方安装包…');
  try {
    const r = await apiApps.storeApk(app.id);
    const links = r.links || [];
    if (links.length === 1) {
      downloadFile(links[0].url, app.id, app.version);
      markInstalled(app.id, app.version);
      toast('已开始下载 ' + links[0].name);
      return;
    }
    if (links.length > 1) {
      openSheet({ title: '选择安装包', body: `<div class="list">${links.map((l) => `
        <button class="list-item" data-dl="${attr(l.url)}">
          <span class="li__lead">${icon('android', 'ms--18')}</span>
          <span class="li__body"><span class="li__title wrap-any">${esc(l.name)}</span>
            <span class="li__sup">官方直链下载</span></span>
          <span class="li__trail">${icon('download')}</span></button>`).join('')}</div>` });
      $$('#sheetLayer [data-dl]').forEach((b) => b.onclick = () => {
        markInstalled(app.id, app.version);
        downloadFile(b.dataset.dl, app.id, app.version, b.querySelector('.li__title').textContent.trim());
      });
      return;
    }
    openSheet({ title: '没有官方直链', body: `<p class="small muted">「${esc(app.name)}」的官网没有公开 .apk 直链，只能打开官方下载页获取安装包。</p>
      <div class="row" style="gap:8px"><button class="btn btn--filled btn--sm" data-act="site">${icon('open_in_browser', 'ms--18')}打开官方下载页</button></div>` });
    $('[data-act="site"]').onclick = () => { closeSheet(); openBrowser(app.storeUrl || app.homepage || ''); };
  } catch (e) {
    toast('解析失败：' + e.message);
  }
}

function downloadFile(url, appId, version, nameHint) {
  if (!url || url === 'undefined' || url === 'null') {
    toast('这个应用没有直接下载包，正在打开详情页');
    if (appId) go('#/app/' + encodeURIComponent(appId));
    return;
  }
  return startDownload(url, { appId, version, name: nameHint });
}

/* ---------------- 下载：网页直接走浏览器下载；客户端交给系统下载器 ---------------- */
const DL = { apk: '/downloads/GitAppStore-1.2.0.apk', win: '/downloads/GitAppStore-1.2.0-Setup.exe' };

function downloadFile(url, appId, version, nameHint) {
  if (!url || url === 'undefined' || url === 'null') {
    toast('这个应用没有直接下载包');
    if (appId) go('#/app/' + encodeURIComponent(appId));
    return;
  }
  return startDownload(url, { appId, version, name: nameHint });
}

function startDownload(url, opts) {
  const o = opts || {};
  const abs = /^https?:/.test(url) ? url : SERVER + url;
  let name = o.name || decodeURIComponent((abs.split('?')[0].split('/').pop() || 'download.bin')) || 'download.bin';
  try {
    if (window.AndroidBridge && AndroidBridge.downloadApk) {
      AndroidBridge.downloadApk(abs);
      if (o.appId) markInstalled(o.appId, o.version || '');
      toast('已交给系统下载器，完成后会弹出安装');
      return;
    }
    if (window.desktopBridge && desktopBridge.download) {
      desktopBridge.download(abs);
      if (o.appId) markInstalled(o.appId, o.version || '');
      toast('已开始下载：' + name);
      return;
    }
  } catch (e) {}
  /* 浏览器：直接用浏览器自己的下载，不走应用内进度面板 */
  const target = abs.indexOf(SERVER + '/') === 0 ? abs : SERVER + '/api/dl?u=' + encodeURIComponent(abs) + '&name=' + encodeURIComponent(name);
  const a = document.createElement('a');
  a.href = target;
  a.download = name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (o.appId) markInstalled(o.appId, o.version || '');
  toast('已开始下载：' + name);
}
function openExternal(url) {
  try {
    if (window.AndroidBridge && AndroidBridge.openExternal) { AndroidBridge.openExternal(url); return; }
    if (window.desktopBridge && desktopBridge.open) { desktopBridge.open(url); return; }
  } catch (e) {}
  window.open(url, '_blank', 'noreferrer');
}

/* ---------------- 语音搜索（可用则用 Web Speech） ---------------- */
function startVoiceSearch(cb) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('当前环境不支持语音识别，请直接输入'); return; }
  const rec = new SR();
  rec.lang = 'zh-CN';
  rec.interimResults = false;
  toast('请说出要搜索的内容…');
  rec.onresult = (e) => {
    const text = e.results[0][0].transcript.trim();
    if (text) cb(text);
  };
  rec.onerror = () => toast('没有听清，请重试');
  rec.start();
}

/* ============================ 设置 ============================ */
async function viewSettings() {
  const me = state.me;
  const theme = lsGet(LS.theme, 'auto');
  const html = `
  <div class="page">
    <div class="box box--low">
      <div class="row">
        <span class="li__lead" style="width:52px;height:52px">${icon('account_circle', 'ms--32')}</span>
        <div class="li__body">
          <div class="li__title">${me ? esc(me.name) : '未登录'}</div>
          <div class="li__sup">${me ? esc(me.email) : '登录后可发表评分评论、同步收藏'}</div>
        </div>
        <button class="btn ${me ? 'btn--outlined' : 'btn--filled'} btn--sm" data-act="account">${me ? '账号' : '登录 / 注册'}</button>
      </div>
    </div>

    <div class="section"><div class="section__title">外观</div>
      <div class="box">
        <div class="row row--between"><span class="small">主题模式</span><span class="tiny muted" id="themeNow">${themeLabel(theme)}</span></div>
        <div class="row row--wrap" style="gap:18px">
          ${[['light', '浅色'], ['dark', '深色'], ['auto', '跟随系统']].map(([k, l]) => `
            <label class="rd"><input type="radio" name="theme" value="${k}" ${theme === k ? 'checked' : ''} /><span class="rd__dot"></span>${l}</label>`).join('')}
        </div>
        <div class="divider"></div>
        <div class="row row--between"><span class="small">内容缩放</span></div>
        <div class="slider">
          ${icon('text_fields', 'ms--20')}
          <input type="range" min="20" max="60" value="${state.settings.zoom}" id="zoomRange" style="--fill:${state.settings.zoom}%" />
          <output id="zoomOut">${state.settings.zoom}%</output>
        </div>
      </div>
    </div>

    <div class="section"><div class="section__title">客户端更新</div>
      <div class="list">

        <button class="list-item" data-act="check">
          <span class="li__lead">${icon('refresh')}</span>
          <span class="li__body"><span class="li__title">立即检查客户端更新</span><span class="li__sup">当前版本 ${esc(clientVersion())}（${esc(platform())}）</span></span>
          <span class="li__trail">${icon('chevron_right')}</span>
        </button>
      </div>
    </div>

        <div class="section"><div class="section__title">获取客户端</div>
      <div class="list">
        <button class="list-item" data-act="dl-win">
          <span class="li__lead">${icon('desktop_windows')}</span>
          <span class="li__body"><span class="li__title">下载 Windows 电脑版</span><span class="li__sup">.exe 安装包（NSIS），自定义无边框窗口</span></span>
          <span class="li__trail">${icon('download')}</span>
        </button>
        <button class="list-item" data-act="dl-apk">
          <span class="li__lead">${icon('phone_android')}</span>
          <span class="li__body"><span class="li__title">下载 Android 手机版</span><span class="li__sup">.apk 安装包，安装后自动检查更新</span></span>
          <span class="li__trail">${icon('download')}</span>
        </button>
      </div>
    </div>
<div class="section"><div class="section__title">内容</div>
      <div class="list">
        <button class="list-item" data-act="library">
          <span class="li__lead">${icon('bookmark')}</span>
          <span class="li__body"><span class="li__title">收藏与更新</span><span class="li__sup">${state.favs.length} 个收藏 · ${state.updates.length} 个待更新</span></span>
          <span class="li__trail">${icon('chevron_right')}</span>
        </button>
        <button class="list-item" data-act="follows">
          <span class="li__lead">${icon('person')}</span>
          <span class="li__body"><span class="li__title">关注的开发者</span><span class="li__sup">${state.follows.length} 位</span></span>
          <span class="li__trail">${icon('chevron_right')}</span>
        </button>
        ${me && me.role === 'admin' ? `<button class="list-item" data-act="admin">
          <span class="li__lead">${icon('admin_panel_settings')}</span>
          <span class="li__body"><span class="li__title">审核与管理后台</span><span class="li__sup">评论审核、应用上架、用户与邮件设置</span></span>
          <span class="li__trail">${icon('chevron_right')}</span>
        </button>` : ''}
      </div>
    </div>

    <div class="section"><div class="section__title">关于</div>
      <div class="box box--outline">
        <dl class="kv">
          <dt>应用名称</dt><dd>Git App-Store</dd>
          <dt>客户端版本</dt><dd>${esc(clientVersion())} · ${esc(platform())}</dd>
          <dt>服务器</dt><dd>已连接（地址已隐藏）</dd>
          <dt>许可协议</dt><dd>Apache-2.0（开源）</dd>
        </dl>
        <div class="divider"></div>
        <div class="row row--wrap" style="gap:8px">
          <button class="btn btn--tonal btn--sm" data-act="repo">${icon('code', 'ms--18')}开源地址</button>
          <button class="btn btn--text btn--sm" data-act="mapcard">${icon('map', 'ms--18')}服务器位置</button>
        </div>
      </div>
    </div>
  </div>`;

  return {
    html,
    mount(root) {
      $('[data-act="account"]', root).onclick = () => go(state.me ? '#/account' : '#/auth');
      $$('input[name="theme"]', root).forEach((r) => r.onchange = () => {
        applyTheme(r.value);
        $('#themeNow', root).textContent = themeLabel(r.value);
      });
      const zr = $('#zoomRange', root);
      zr.oninput = () => {
        zr.style.setProperty('--fill', zr.value + '%');
        $('#zoomOut', root).textContent = zr.value + '%';
        document.documentElement.style.fontSize = (14 + (zr.value - 40) * 0.1) + 'px';
        state.settings.zoom = Number(zr.value);
        lsSet(LS.zoom, Number(zr.value));
      };

      $('[data-act="check"]', root).onclick = () => checkClientUpdate(false);
      const dWin = $('[data-act="dl-win"]', root);
      if (dWin) dWin.onclick = () => startDownload(DL.win);
      const dApk = $('[data-act="dl-apk"]', root);
      if (dApk) dApk.onclick = () => startDownload(DL.apk);
      $('[data-act="library"]', root).onclick = () => go('#/library');
      $('[data-act="follows"]', root).onclick = () => {
        openSheet({ title: '关注的开发者', body: state.follows.length ? `<div class="list">${state.follows.map((d) => `
          <div class="list-item"><span class="li__lead">${icon('person')}</span>
          <span class="li__body"><span class="li__title">${esc(d)}</span></span>
          <button class="btn btn--text btn--sm" data-unfollow="${attr(d)}">取消关注</button></div>`).join('')}</div>`
          : emptyHtml('person', '还没有关注开发者', '在应用详情页可以关注。') });
        $$('[data-unfollow]').forEach((b) => b.onclick = () => {
          toggleFollow(b.dataset.unfollow);
          closeSheet();
          go('#/settings');
        });
      };
      const ad = $('[data-act="admin"]', root);
      if (ad) ad.onclick = () => go('#/admin');
      $('[data-act="repo"]', root).onclick = () => openBrowser(location.origin + '/#/about');
      $('[data-act="mapcard"]', root).onclick = () => {
        openSheet({ title: '服务状态', body: `
          <div class="map-card"><div class="map-card__pin">${icon('cloud_done', 'ms--32')}
            <span class="small">Git App-Store 服务端已连接</span>
            <span class="tiny muted">连接地址已隐藏，可在客户端设置中修改</span></div></div>
          <div class="tiny muted">服务端经过内网穿透对外提供访问，客户端会自动跟随当前地址。</div>` });
      };
    }
  };
}

/* ============================ 账号 ============================ */
async function viewAccount() {
  const me = state.me;
  if (!me) return viewAuth();
  const r = await apiAdmin.reviews().catch(() => ({ items: [] }));
  const mine = (r.items || []).filter((x) => x.userId === me.id).slice(0, 10);
  const html = `
  <div class="page">
    <div class="box">
      <div class="row">
        <span class="li__lead" style="width:56px;height:56px">${icon('account_circle', 'ms--32')}</span>
        <div class="li__body"><div class="li__title" style="font-size:18px">${esc(me.name)}</div>
          <div class="li__sup">${esc(me.email)}</div></div>
        <span class="chip chip--static">${me.role === 'admin' ? '管理员' : '用户'}</span>
      </div>
      <div class="divider"></div>
      <div class="kpis">
        <div class="kpi"><b>${state.favs.length}</b><span>收藏</span></div>
        <div class="kpi"><b>${Object.keys(state.installed).length}</b><span>安装记录</span></div>
        <div class="kpi"><b>${mine.length}</b><span>我的评价</span></div>
        <div class="kpi"><b>${state.follows.length}</b><span>关注开发者</span></div>
      </div>
    </div>
    ${mine.length ? `<div class="section"><div class="section__title">我的评价</div><div class="list">
      ${mine.map((v) => `<div class="mod-item"><div class="mod-item__head">${starsHtml(v.rating)}
        <span class="status-pill status-pill--${v.status}">${v.status === 'approved' ? '已发布' : v.status === 'pending' ? '待审核' : '未通过'}</span>
        <span class="tiny muted">${fmtDate(v.createdAt)}</span></div>
        <div class="mod-item__text">${esc(v.text)}</div>
        <div class="mod-item__acts"><button class="btn btn--text btn--sm" data-app="${attr(v.appId)}">查看应用</button></div></div>`).join('')}
    </div></div>` : ''}
    <div class="list">
      <button class="list-item" data-act="logout"><span class="li__lead">${icon('logout')}</span>
        <span class="li__body"><span class="li__title">退出登录</span><span class="li__sup">退出后收藏仍保留在本机</span></span>
        <span class="li__trail">${icon('chevron_right')}</span></button>
    </div>
  </div>`;
  return {
    html,
    mount(root) {
      bindAppLinks(root);
      $('[data-act="logout"]', root).onclick = async () => {
        const ok = await dialog({ icon: 'logout', title: '退出登录', sup: '退出后需要重新验证邮箱才能发表评论。', okLabel: '退出' });
        if (!ok) return;
        try { await apiAuth.logout(); } catch (e) {}
        state.token = ''; state.me = null; lsSet(LS.token, '');
        toast('已退出登录');
        go('#/settings');
      };
    }
  };
}

/* ---------------- 登录 / 注册 / 找回（覆盖邮箱验证码） ---------------- */
function viewAuth(mode) {
  const m = mode || 'login';
  const devCode = state.meta && state.meta.devCode;
  const html = `
  <div class="auth">
    <div class="auth__head">
      <div class="auth__title">${m === 'login' ? '欢迎回来' : m === 'register' ? '创建账号' : '重置密码'}</div>
      <div class="auth__sup">${m === 'login' ? '使用邮箱与密码登录 Git App-Store' : m === 'register' ? '邮箱验证后即可评分、评论与同步收藏' : '通过邮箱验证码重设密码'}</div>
    </div>
    <div class="tabs" id="authTabs">
      ${[['login', '登录'], ['register', '注册'], ['reset', '找回密码']].map(([k, l]) =>
        `<button class="tabs__tab ${k === m ? 'active' : ''}" data-tab="${k}">${l}</button>`).join('')}
    </div>
    <div class="auth__form">
      <div class="tf" id="tfEmail">${icon('mail')}
        <div class="tf__field"><input id="email" type="email" placeholder=" " autocomplete="username" /><label class="tf__label" for="email">邮箱地址</label></div>
      </div>
      ${m === 'register' ? `<div class="tf" id="tfName">${icon('person')}
        <div class="tf__field"><input id="name" placeholder=" " maxlength="24" /><label class="tf__label" for="name">昵称（可选）</label></div></div>` : ''}
      <div class="code-row">
        <div class="tf" id="tfCode">${icon('key')}
          <div class="tf__field"><input id="code" inputmode="numeric" maxlength="6" placeholder=" " /><label class="tf__label" for="code">邮箱验证码</label></div>
        </div>
        <button class="btn btn--tonal" id="sendCode">获取验证码</button>
      </div>
      ${devCode && devCode.enabled ? `<div class="box box--outline" style="padding:12px">
        ${icon('verified_user', 'ms--20')} <span class="small">已开启验证码覆盖：可直接使用固定验证码 <b>${esc(devCode.code)}</b>（调试模式）</span></div>` : ''}
      <div class="tf" id="tfPass">${icon('lock')}
        <div class="tf__field"><input id="password" type="password" placeholder=" " autocomplete="current-password" /><label class="tf__label" for="password">密码（至少 6 位）</label></div>
        <button class="iconbtn" id="passEye" title="显示密码">${icon('visibility')}</button>
      </div>
      ${m === 'register' ? `<label class="cb"><input type="checkbox" id="agree" /><span class="cb__box">${icon('check', 'ms--18')}</span>我已阅读并同意评论审核规则</label>` : ''}
      <button class="btn btn--filled btn--block btn--lg" id="submitBtn">
        ${icon('login')}<span>${m === 'login' ? '登录' : m === 'register' ? '注册并登录' : '重置密码'}</span></button>
      <div class="tiny muted" style="text-align:center">验证码邮件标题为 “Your verification code”，中英文双语内容，有效期 10 分钟。</div>
    </div>
  </div>`;
  return {
    html,
    mount(root) {
      const email = $('#email', root), code = $('#code', root), pass = $('#password', root);
      const bindFloat = (input, wrap) => {
        const upd = () => wrap.classList.toggle('filled', !!input.value);
        input.addEventListener('input', upd);
        input.addEventListener('blur', upd);
        upd();
      };
      [['#email', '#tfEmail'], ['#code', '#tfCode'], ['#password', '#tfPass']].forEach(([i, w]) => bindFloat($(i, root), $(w, root)));
      const nameWrap = $('#tfName', root);
      if (nameWrap) bindFloat($('#name', root), nameWrap);

      $('#passEye', root).onclick = () => {
        const on = pass.type === 'password';
        pass.type = on ? 'text' : 'password';
        $('#passEye', root).innerHTML = icon(on ? 'visibility_off' : 'visibility');
      };

      let left = 0, timer = 0;
      const sendBtn = $('#sendCode', root);
      sendBtn.onclick = async () => {
        if (left > 0) return;
        const addr = email.value.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(addr)) { toast('请输入正确的邮箱地址'); return; }
        sendBtn.disabled = true;
        sendBtn.innerHTML = `<span class="ldi ldi--sm"><span class="ldi__shape"></span></span>`;
        try {
          const r = await apiAuth.sendCode(addr, m === 'reset' ? 'reset' : 'register' === m ? 'register' : 'register');
          toast(r.message || '验证码已发送');
          left = 60;
          clearInterval(timer);
          timer = setInterval(() => {
            left -= 1;
            if (left <= 0) {
              clearInterval(timer);
              sendBtn.disabled = false;
              sendBtn.textContent = '重新发送';
            } else {
              sendBtn.textContent = left + ' 秒后重发';
            }
          }, 1000);
          sendBtn.textContent = left + ' 秒后重发';
        } catch (e) {
          sendBtn.disabled = false;
          sendBtn.textContent = '获取验证码';
          if (e.status === 409) toast('该邮箱已注册，请直接登录');
          else if (e.status === 404) toast('该邮箱尚未注册');
          else toast(e.message);
        }
      };

      $$('#authTabs .tabs__tab', root).forEach((b) => b.onclick = () => go('#/auth/' + b.dataset.tab));

      $('#submitBtn', root).onclick = async () => {
        const addr = email.value.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(addr)) { toast('请输入正确的邮箱地址'); return; }
        if (pass.value.length < 6) { toast('密码至少 6 位'); return; }
        const btn = $('#submitBtn', root);
        btn.disabled = true;
        const old = btn.innerHTML;
        btn.innerHTML = `<span class="ldi ldi--sm"><span class="ldi__shape"></span></span>`;
        try {
          let r;
          if (m === 'login') {
            r = await apiAuth.login({ email: addr, password: pass.value });
          } else if (m === 'register') {
            if (!$('#agree', root).checked) { toast('请先勾选同意审核规则'); btn.disabled = false; btn.innerHTML = old; return; }
            r = await apiAuth.register({ email: addr, code: code.value.trim(), password: pass.value, name: ($('#name', root) || {}).value });
          } else {
            await apiAuth.reset({ email: addr, code: code.value.trim(), password: pass.value });
            toast('密码已重置，请重新登录');
            go('#/auth/login');
            return;
          }
          state.token = r.token; state.me = r.user; lsSet(LS.token, r.token);
          toast('欢迎，' + r.user.name);
          go('#/home');
        } catch (e) {
          toast(e.message);
          btn.disabled = false;
          btn.innerHTML = old;
        }
      };
    }
  };
}

/* ============================ 管理后台 ============================ */
async function viewAdmin(ctx) {
  const tab = (ctx.query && ctx.query.tab) || 'overview';
  if (!state.me || state.me.role !== 'admin') {
    return { html: `<div class="page">${emptyHtml('shield', '需要管理员权限', '请用管理员邮箱登录后再访问审核后台。',
      `<button class="btn btn--tonal" data-act="auth">去登录</button>`)}</div>`, mount(root) { const b = $('[data-act="auth"]', root); if (b) b.onclick = () => go('#/auth'); } };
  }
  const tabs = [
    { key: 'overview', label: '概览', icon: 'insights' },
    { key: 'review', label: '审核', icon: 'fact_check' },
    { key: 'apps', label: '上架', icon: 'inventory_2' },
    { key: 'users', label: '用户', icon: 'group' },
    { key: 'settings', label: '设置', icon: 'tune' }
  ];
  const html = `
  <div class="page">
    <div class="admin-tabs tabs">
      ${tabs.map((t) => `<button class="tabs__tab ${t.key === tab ? 'active' : ''}" data-tab="${t.key}">
        ${icon(t.icon, 'ms--18')}<span>${t.label}</span></button>`).join('')}
    </div>
    <div id="adminBody">${skeletonList(2, 96)}</div>
  </div>`;
  return {
    html,
    mount(root) {
      $$('#adminBody', root);
      $$('.admin-tabs .tabs__tab', root).forEach((b) => b.onclick = () => go('#/admin?tab=' + b.dataset.tab));
      renderAdminTab(root, tab);
    }
  };
}

async function renderAdminTab(root, tab) {
  const body = $('#adminBody', root);
  if (!body) return;
  try {
    if (tab === 'overview') {
      const o = await apiAdmin.overview();
      body.innerHTML = `
        <div class="kpis">
          <div class="kpi"><b>${fmtNum(o.users)}</b><span>注册用户</span></div>
          <div class="kpi"><b>${fmtNum(o.reviews)}</b><span>评论总数</span></div>
          <div class="kpi"><b>${fmtNum(o.pending)}</b><span>待审核</span></div>
          <div class="kpi"><b>${fmtNum(o.catalog)}</b><span>自制应用</span></div>
        </div>
        <div class="box">
          <div class="row row--between"><div class="bold">系统状态</div>
            <button class="btn btn--tonal btn--sm" data-act="refresh">${icon('refresh', 'ms--18')}重建索引</button></div>
          <dl class="kv">
            <dt>SMTP 邮箱</dt><dd>${esc(o.mail.user || '—')} ${o.mail.configured ? '<span class="status-pill status-pill--approved">已配置</span>' : '<span class="status-pill status-pill--rejected">未配置</span>'}</dd>
            <dt>GitHub Token</dt><dd>${o.githubToken ? '已配置' : '未配置（走 ungh 公共接口）'}</dd>
            <dt>客户端版本</dt><dd>android ${esc(o.clientVersion.android)} · desktop ${esc(o.clientVersion.desktop)} · web ${esc(o.clientVersion.web)}</dd>
            <dt>访问量 / 下载</dt><dd>${fmtNum(o.visits)} / ${fmtNum(o.downloads)}</dd>
          </dl>
        </div>`;
      $('[data-act="refresh"]', body).onclick = async (e) => {
        e.currentTarget.disabled = true;
        try { await apiAdmin.refresh(); toast('索引已重建'); renderAdminTab(root, tab); }
        catch (e2) { toast('重建失败：' + e2.message); e.currentTarget.disabled = false; }
      };
      return;
    }
    if (tab === 'review') {
      const r = await apiAdmin.pending();
      const items = r.items || [];
      body.innerHTML = items.length ? `<div class="list">${items.map((v) => `
        <div class="mod-item">
          <div class="mod-item__head">
            ${starsHtml(v.rating)}
            <span class="bold">${esc(v.name || '匿名')}</span>
            <span class="status-pill status-pill--${v.status}">${v.status === 'pending' ? '待审核' : '已拒绝'}</span>
            <span class="tiny muted">${fmtDate(v.createdAt)}</span>
            <span class="tiny muted wrap-any">${esc(v.appId)}</span>
          </div>
          <div class="mod-item__text">${esc(v.text)}</div>
          <div class="tiny muted">自动审核：${esc(v.modReason || '—')}</div>
          <div class="mod-item__acts">
            <button class="btn btn--filled btn--sm" data-mod="approve" data-id="${attr(v.id)}">${icon('check', 'ms--18')}通过</button>
            <button class="btn btn--tonal btn--sm" data-mod="reject" data-id="${attr(v.id)}">${icon('block', 'ms--18')}拒绝</button>
            <button class="btn btn--text btn--sm" data-mod="delete" data-id="${attr(v.id)}">${icon('delete', 'ms--18')}删除</button>
          </div>
        </div>`).join('')}</div>`
        : emptyHtml('fact_check', '没有待审核评论', '自动审核通过的内容会直接显示。');
      $$('[data-mod]', body).forEach((b) => b.onclick = async () => {
        const act = b.dataset.mod;
        if (act === 'delete') {
          const ok = await dialog({ icon: 'delete', title: '删除这条评论？', sup: '删除后无法恢复。', okLabel: '删除' });
          if (!ok) return;
        }
        try { await apiAdmin.moderate(b.dataset.id, act, '后台操作'); toast('操作成功'); renderAdminTab(root, tab); }
        catch (e) { toast(e.message); }
      });
      return;
    }
    if (tab === 'apps') {
      const r = await apiAdmin.overview();
      body.innerHTML = `
        <div class="box">
          <div class="bold">上架自制应用</div>
          <div class="tf"><div class="tf__field"><input id="apName" placeholder=" " /><label class="tf__label">应用名称 *</label></div></div>
          <div class="row" style="gap:10px">
            <div class="tf grow"><div class="tf__field"><input id="apVer" placeholder=" " value="1.0.0" /><label class="tf__label">版本号</label></div></div>
            <div class="tf grow"><div class="tf__field"><input id="apPkg" placeholder=" " /><label class="tf__label">包名</label></div></div>
          </div>
          <div class="tf"><div class="tf__field"><input id="apDl" placeholder=" " /><label class="tf__label">下载地址（/downloads/… 或 https://…）</label></div></div>
          <div class="tf tf--textarea"><div class="tf__field"><textarea id="apDesc" rows="3" placeholder=" "></textarea><label class="tf__label">简介</label></div></div>
          <label class="btn btn--outlined btn--sm" style="cursor:pointer">${icon('cloud_upload', 'ms--18')}上传安装包
            <input type="file" id="apFile" hidden /></label>
          <div class="tiny muted" id="apUpState"></div>
          <div class="row row--between">
            <span class="tiny muted">共 ${r.catalog} 个自制应用</span>
            <button class="btn btn--filled btn--sm" id="apSave">${icon('save', 'ms--18')}保存上架</button>
          </div>
        </div>
        <div class="section"><div class="section__title">自制应用列表</div>
          <div class="list" id="apList">${skeletonList(2, 70)}</div></div>`;
      const list = $('#apList', body);
      const apps = await apiApps.list({ type: 'custom', size: 40 }).catch(() => ({ items: [] }));
      list.innerHTML = (apps.items || []).length ? (apps.items || []).map((a) => `
        <div class="list-item">
          ${appIconHtml(a, 'sm')}
          <span class="li__body"><span class="li__title">${esc(a.name)}</span>
            <span class="li__sup">v${esc(a.version || '—')} · ${esc(a.packageName || a.id)}</span></span>
          <button class="iconbtn" data-del="${attr(a.id)}" title="删除">${icon('delete')}</button>
        </div>`).join('') : emptyHtml('inventory_2', '还没有自制应用', '用上面的表单上架第一个。');
      $$('[data-del]', list).forEach((b) => b.onclick = async () => {
        const ok = await dialog({ icon: 'delete', title: '下线这个应用？', sup: '列表中将不再展示，可重新上架。', okLabel: '下线' });
        if (!ok) return;
        try { await apiAdmin.delApp(b.dataset.del); toast('已下线'); renderAdminTab(root, tab); } catch (e) { toast(e.message); }
      });
      $('#apFile', body).onchange = async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        $('#apUpState', body).innerHTML = `<span class="row">${icon('hourglass_top', 'ms--18')}正在上传 ${esc(f.name)}…</span>`;
        try {
          const res = await fetch(SERVER + '/api/admin/upload?name=' + encodeURIComponent(f.name), {
            method: 'PUT', headers: state.token ? { Authorization: 'Bearer ' + state.token } : {}, body: f
          });
          const j = await res.json();
          if (!res.ok) throw new Error(j.error || '上传失败');
          $('#apDl', body).value = j.url;
          $('#apUpState', body).innerHTML = `<span class="row">${icon('cloud_done', 'ms--18')}已上传：${esc(j.url)}（${bytes(j.size)}）</span>`;
        } catch (err) {
          $('#apUpState', body).textContent = '上传失败：' + err.message;
        }
      };
      $('#apSave', body).onclick = async () => {
        const name = $('#apName', body).value.trim();
        if (!name) { toast('请填写应用名称'); return; }
        try {
          await apiAdmin.saveApp({
            name, version: $('#apVer', body).value.trim() || '1.0.0', packageName: $('#apPkg', body).value.trim(),
            downloadUrl: $('#apDl', body).value.trim(), description: $('#apDesc', body).value.trim(),
            platform: ['android', 'windows'], type: 'custom'
          });
          toast('已上架');
          renderAdminTab(root, tab);
        } catch (e) { toast(e.message); }
      };
      return;
    }
    if (tab === 'users') {
      const r = await apiAdmin.users();
      body.innerHTML = `<div class="list">${(r.items || []).map((u) => `
        <div class="list-item">
          <span class="li__lead">${icon(u.admin ? 'admin_panel_settings' : 'person')}</span>
          <span class="li__body"><span class="li__title">${esc(u.name)} ${u.banned ? '<span class="status-pill status-pill--rejected">已停用</span>' : ''}</span>
            <span class="li__sup">${esc(u.email)} · ${u.admin ? '管理员' : '用户'} · ${u.reviews} 条评论</span></span>
          <button class="btn btn--text btn--sm" data-ban="${attr(u.id)}" data-state="${u.banned ? '1' : '0'}">${u.banned ? '恢复' : '停用'}</button>
        </div>`).join('') || emptyHtml('group', '还没有用户', '')}</div>`;
      $$('[data-ban]', body).forEach((b) => b.onclick = async () => {
        try { await apiAdmin.ban(b.dataset.ban, b.dataset.state !== '1'); toast('已更新'); renderAdminTab(root, tab); }
        catch (e) { toast(e.message); }
      });
      return;
    }
    /* 设置：SMTP、客户端版本、固定验证码（覆盖邮箱验证码）、定时任务 */
    const meta = state.meta || await apiApps.meta();
    const dv = (meta.devCode || {});
    body.innerHTML = `
      <div class="box">
        <div class="bold">邮件发送（163 SMTP）</div>
        <div class="tf"><div class="tf__field"><input id="mUser" placeholder=" " value="${attr(meta.mailUser || '')}" /><label class="tf__label">发件邮箱</label></div></div>
        <div class="tf"><div class="tf__field"><input id="mPass" type="password" placeholder="授权码（留空不修改）" /></div></div>
        <div class="row" style="gap:10px">
          <div class="tf grow"><div class="tf__field"><input id="mHost" placeholder=" " value="smtp.163.com" /><label class="tf__label">SMTP 主机</label></div></div>
          <div class="tf" style="max-width:130px"><div class="tf__field"><input id="mPort" placeholder=" " value="465" /><label class="tf__label">端口</label></div></div>
        </div>
        <div class="row row--wrap" style="gap:8px">
          <button class="btn btn--filled btn--sm" id="mSave">${icon('save', 'ms--18')}保存</button>
          <button class="btn btn--outlined btn--sm" id="mTest">${icon('mail', 'ms--18')}发测试邮件</button>
        </div>
      </div>

      <div class="box">
        <div class="row row--between"><div class="bold">验证码覆盖（调试）</div>
          <label class="switch"><input type="checkbox" id="devOn" ${dv.enabled ? 'checked' : ''} /><span class="switch__track"></span><span class="switch__thumb"></span></label></div>
        <div class="tiny muted">开启后，登录/注册/找回密码除真实邮件验证码外，还接受下面这个固定验证码；可用它跳过邮件等待。默认关闭。</div>
        <div class="row" style="gap:10px">
          <div class="tf grow"><div class="tf__field"><input id="devCode" placeholder=" " value="${attr(dv.code || '666666')}" maxlength="6" /><label class="tf__label">固定验证码</label></div></div>
          <button class="btn btn--tonal btn--sm" id="devSave">${icon('save', 'ms--18')}保存</button>
        </div>
      </div>

      <div class="box">
        <div class="bold">客户端版本</div>
        <div class="row" style="gap:10px">
          <div class="tf grow"><div class="tf__field"><input id="cvAndroid" placeholder=" " value="${attr(meta.clientVersion ? meta.clientVersion.android : '1.0.0')}" /><label class="tf__label">Android</label></div></div>
          <div class="tf grow"><div class="tf__field"><input id="cvDesktop" placeholder=" " value="${attr(meta.clientVersion ? meta.clientVersion.desktop : '1.0.0')}" /><label class="tf__label">桌面端</label></div></div>
          <div class="tf grow"><div class="tf__field"><input id="cvWeb" placeholder=" " value="${attr(meta.clientVersion ? meta.clientVersion.web : '1.0.0')}" /><label class="tf__label">Web</label></div></div>
        </div>
        <button class="btn btn--filled btn--sm" id="cvSave" style="align-self:flex-start">${icon('save', 'ms--18')}保存版本号</button>
      </div>

      <div class="box">
        <div class="bold">索引定时刷新</div>
        <div class="row row--wrap" style="gap:10px">
          <button class="btn btn--outlined btn--sm" id="pickDate">${icon('event', 'ms--18')}选择日期</button>
          <button class="btn btn--outlined btn--sm" id="pickTime">${icon('schedule', 'ms--18')}选择时间</button>
          <span class="tiny muted" id="pickOut">每天 03:30 自动重建 GitHub 索引</span>
        </div>
      </div>`;

    $('#mSave', body).onclick = async () => {
      try {
        await apiAdmin.settings({ mail: {
          user: $('#mUser', body).value.trim(), pass: $('#mPass', body).value,
          host: $('#mHost', body).value.trim(), port: Number($('#mPort', body).value || 465)
        } });
        toast('邮件设置已保存');
      } catch (e) { toast(e.message); }
    };
    $('#mTest', body).onclick = async () => {
      try { const r = await apiAdmin.mailTest($('#mUser', body).value.trim()); toast(r.ok ? '测试邮件已发送' : ('失败：' + (r.error || '')), null, null, 5000); }
      catch (e) { toast(e.message); }
    };
    $('#devSave', body).onclick = async () => {
      try {
        await apiAdmin.settings({ devCode: { enabled: $('#devOn', body).checked, code: $('#devCode', body).value.trim() || '666666' } });
        state.meta = null;
        toast('验证码覆盖设置已保存');
        renderAdminTab(root, tab);
      } catch (e) { toast(e.message); }
    };
    $('#devOn', body).onchange = () => { /* 保存时生效 */ };
    $('#cvSave', body).onclick = async () => {
      try {
        await apiAdmin.settings({ clientVersion: {
          android: $('#cvAndroid', body).value.trim() || '1.0.0',
          desktop: $('#cvDesktop', body).value.trim() || '1.0.0',
          web: $('#cvWeb', body).value.trim() || '1.0.0'
        } });
        state.meta = null;
        toast('客户端版本号已更新');
      } catch (e) { toast(e.message); }
    };
    $('#pickDate', body).onclick = () => openDatePicker((d) => { $('#pickOut', body).textContent = d + ' 03:30 自动重建 GitHub 索引'; });
    $('#pickTime', body).onclick = () => openTimePicker((t) => { $('#pickOut', body).textContent = '每天 ' + t + ' 自动重建 GitHub 索引'; });
  } catch (e) {
    body.innerHTML = emptyHtml('error', '加载失败', e.message);
  }
}

/* ---------------- datePicker（M3 modal 日历） ---------------- */
function openDatePicker(onPick) {
  const now = new Date();
  let viewY = now.getFullYear(), viewM = now.getMonth();
  const body = `<div class="picker"><div class="picker__head" id="calHead"></div>
    <div class="cal" id="calGrid"></div></div>
    <div class="row" style="justify-content:flex-end;gap:8px" id="calFoot">
      <button class="btn btn--text btn--sm" data-act="cancel">取消</button>
      <button class="btn btn--filled btn--sm" data-act="ok">确定</button></div>`;
  const layer = openSheet({ title: '选择日期', body });
  let sel = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const draw = () => {
    $('#calHead', layer).innerHTML = `
      <button class="iconbtn" data-nav="-1">${icon('chevron_left')}</button>
      <span class="grow bold">${viewY} 年 ${viewM + 1} 月</span>
      <button class="iconbtn" data-nav="1">${icon('chevron_right')}</button>`;
    $$('[data-nav]', layer).forEach((b) => b.onclick = () => {
      viewM += Number(b.dataset.nav);
      if (viewM < 0) { viewM = 11; viewY--; }
      if (viewM > 11) { viewM = 0; viewY++; }
      draw();
    });
    const first = new Date(viewY, viewM, 1);
    const startDow = (first.getDay() + 6) % 7;
    const days = new Date(viewY, viewM + 1, 0).getDate();
    const prevDays = new Date(viewY, viewM, 0).getDate();
    let cells = '';
    ['一', '二', '三', '四', '五', '六', '日'].forEach((d) => { cells += `<div class="cal__dow">${d}</div>`; });
    for (let i = startDow - 1; i >= 0; i--) cells += `<div class="cal__day muted">${prevDays - i}</div>`;
    for (let d = 1; d <= days; d++) {
      const isSel = sel && sel.getFullYear() === viewY && sel.getMonth() === viewM && sel.getDate() === d;
      cells += `<button class="cal__day ${isSel ? 'sel' : ''}" data-day="${d}">${d}</button>`;
    }
    $('#calGrid', layer).innerHTML = cells;
    $$('[data-day]', layer).forEach((b) => b.onclick = () => {
      sel = new Date(viewY, viewM, Number(b.dataset.day));
      draw();
    });
  };
  draw();
  $('[data-act="cancel"]', layer).onclick = () => closeSheet();
  $('[data-act="ok"]', layer).onclick = () => {
    const s = sel.getFullYear() + '-' + String(sel.getMonth() + 1).padStart(2, '0') + '-' + String(sel.getDate()).padStart(2, '0');
    closeSheet();
    onPick && onPick(s);
  };
}

/* ---------------- timePicker（M3 dial） ---------------- */
function openTimePicker(onPick) {
  const now = new Date();
  let h = now.getHours(), m = now.getMinutes();
  const body = `<div class="dial"><div class="dial__face">
      <div class="dial__nums" id="dialNums"></div>
      <div class="dial__center" id="dialCenter">${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}</div>
    </div></div>
    <div class="row" style="justify-content:center;gap:10px" id="dialMode">
      <button class="chip checked" data-mode="h">小时</button>
      <button class="chip" data-mode="m">分钟</button>
    </div>`;
  const layer = openSheet({ title: '选择时间', body });
  let mode = 'h';
  const draw = () => {
    const nums = $('#dialNums', layer);
    const values = mode === 'h' ? Array.from({ length: 12 }, (_, i) => i + 1) : [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
    nums.innerHTML = values.map((v, i) => {
      const ang = (i / 12) * Math.PI * 2 - Math.PI / 2;
      const r = 92;
      const x = 50 + Math.cos(ang) * r / 2.2, y = 50 + Math.sin(ang) * r / 2.2;
      const on = mode === 'h' ? (h % 12 === v % 12) : (m === v);
      return `<button class="dial__num ${on ? 'on' : ''}" style="left:${x}%;top:${y}%" data-v="${v}">${v}</button>`;
    }).join('');
    $$('[data-v]', nums).forEach((b) => b.onclick = () => {
      const v = Number(b.dataset.v);
      if (mode === 'h') h = v === 12 ? 0 : v; else m = v;
      draw();
    });
    $('#dialCenter', layer).textContent = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  };
  draw();
  $$('[data-mode]', layer).forEach((b) => b.onclick = () => {
    mode = b.dataset.mode;
    $$('[data-mode]', layer).forEach((x) => x.classList.toggle('checked', x.dataset.mode === mode));
    draw();
  });
  const foot = document.createElement('div');
  foot.className = 'row';
  foot.style.cssText = 'gap:8px;justify-content:flex-end;width:100%';
  foot.innerHTML = `<button class="btn btn--text btn--sm" data-cancel>取消</button>
    <button class="btn btn--filled btn--sm" data-ok>确定</button>`;
  $('.sheet', layer).appendChild(foot);
  $('[data-cancel]', foot).onclick = () => closeSheet();
  $('[data-ok]', foot).onclick = () => {
    const t = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
    closeSheet();
    onPick && onPick(t);
  };
}

/* ---------------- 绑定卡片跳转 ---------------- */
function bindAppLinks(root) {
  $$('[data-app]', root).forEach((el) => {
    if (el.dataset.bound) return;
    el.dataset.bound = '1';
    el.addEventListener('click', (e) => {
      if (e.target.closest('button[data-dl]')) return;
      go('#/app/' + encodeURIComponent(el.dataset.app));
    });
  });
}
