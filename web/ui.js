/* ===================== Git App-Store · UI 基础组件 =====================
   全部按 Material 3 Expressive 规格实现：snackbar / dialog / bottomSheet /
   menu / 波浪进度 / loadingIndicator / 评分 / 图标底板 等
   ===================================================================== */

const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function attr(s) { return esc(s); }

/* 把 Markdown 尾巴清成可读纯文本（更新日志里常混着 README 的 *** / [文字](链接) / 表格） */
function plainMd(s) {
  return String(s == null ? '' : s)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__|`{1,3})/g, '')
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/\|/g, ' ')
    .replace(/^\s*(?:[-–—]{2,}\s*)+$/gm, '')
    .replace(/^\s*(Download|Downloads|Install|Windows|macOS|Linux|Android|iOS|ARM64|APK|Beta|alpha|beta)\s*$/gim, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function fmtNum(n) {
  n = Number(n) || 0;
  if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
  return String(n);
}
function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso).slice(0, 10);
  const now = Date.now();
  const diff = (now - d.getTime()) / 1000;
  if (diff < 60) return '刚刚';
  if (diff < 3600) return Math.floor(diff / 60) + ' 分钟前';
  if (diff < 86400) return Math.floor(diff / 3600) + ' 小时前';
  if (diff < 86400 * 7) return Math.floor(diff / 86400) + ' 天前';
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function bytes(n) {
  n = Number(n) || 0;
  if (!n) return '—';
  const u = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return n.toFixed(n >= 10 || i === 0 ? 0 : 1) + ' ' + u[i];
}
function hashColor(s) {
  let h = 0;
  for (let i = 0; i < String(s).length; i++) h = (h * 31 + String(s).charCodeAt(i)) % 360;
  return 'hsl(' + h + ' 62% 42%)';
}

/* ---------------- Snackbar（含 撤销 动作） ---------------- */
let snackTimer = 0;
function toast(msg, actionLabel, actionFn, ms) {
  const box = $('#snackbar');
  const txt = $('.snack__text', box);
  const btn = $('.snack__action', box);
  txt.textContent = msg;
  if (actionLabel && actionFn) {
    btn.hidden = false;
    btn.textContent = actionLabel;
    btn.onclick = () => { hideToast(); actionFn(); };
  } else {
    btn.hidden = true;
    btn.onclick = null;
  }
  box.hidden = false;
  box.style.animation = 'none';
  void box.offsetWidth;
  box.style.animation = '';
  clearTimeout(snackTimer);
  snackTimer = setTimeout(hideToast, ms || 3600);
}
function hideToast() {
  const box = $('#snackbar');
  if (box) box.hidden = true;
}

/* ---------------- Dialog（info 图标 + 标题 + 说明） ---------------- */
function dialog(opts) {
  return new Promise((resolve) => {
    const layer = $('#dialogLayer');
    layer.innerHTML = `
      <div class="dialog" role="dialog" aria-modal="true">
        ${opts.icon !== false ? `<div class="dialog__icon">${icon(opts.icon || 'info')}</div>` : ''}
        <h2 class="dialog__title">${esc(opts.title || '确认')}</h2>
        ${opts.sup ? `<p class="dialog__sup">${esc(opts.sup)}</p>` : ''}
        ${opts.body ? `<div class="dialog__body">${opts.body}</div>` : ''}
        <div class="dialog__actions">
          ${opts.cancel === false ? '' : `<button class="btn btn--text" data-act="cancel">${esc(opts.cancelLabel || '取消')}</button>`}
          <button class="btn btn--text" data-act="ok">${esc(opts.okLabel || '确定')}</button>
        </div>
      </div>`;
    layer.hidden = false;
    document.body.classList.add('lock');
    const done = (v) => {
      layer.hidden = true;
      layer.innerHTML = '';
      if (window.__sheetStack) {} else document.body.classList.remove('lock');
      resolve(v);
    };
    $('[data-act="cancel"]', layer).onclick = () => done(false);
    $('[data-act="ok"]', layer).onclick = () => {
      if (opts.validate) {
        const ok = opts.validate(layer);
        if (ok === false) return;
        done(ok);
      } else done(true);
    };
    layer.onclick = (e) => { if (e.target === layer) done(false); };
  });
}

/* ---------------- BottomSheet ---------------- */
let sheetOpen = false;
function openSheet(opts) {
  const layer = $('#sheetLayer');
  layer.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true">
      <div class="sheet__grab"></div>
      ${opts.title ? `<div class="sheet__head"><h2 class="sheet__title">${esc(opts.title)}</h2>${
        opts.headAction || `<button class="iconbtn" data-sheet-close>${icon('close')}</button>`}</div>` : ''}
      <div class="sheet__body">${opts.body || ''}</div>
      ${opts.foot ? `<div class="sheet__foot">${opts.foot}</div>` : ''}
    </div>`;
  layer.hidden = false;
  sheetOpen = true;
  document.body.classList.add('lock');
  layer.onclick = (e) => { if (e.target === layer) closeSheet(); };
  const closers = $$('[data-sheet-close]', layer);
  closers.forEach((b) => b.onclick = closeSheet);
  return layer;
}
function closeSheet() {
  const layer = $('#sheetLayer');
  if (!layer || layer.hidden) return;
  layer.hidden = true;
  layer.innerHTML = '';
  sheetOpen = false;
  if ($('#dialogLayer').hidden) document.body.classList.remove('lock');
}

/* ---------------- 下拉菜单 ---------------- */
function openMenu(anchorEl, items, align) {
  const layer = $('#menuLayer');
  const rect = anchorEl.getBoundingClientRect();
  layer.innerHTML = `<div class="menu" role="menu"></div>`;
  const menu = $('.menu', layer);
  items.forEach((it) => {
    if (it.sep) {
      const s = document.createElement('div');
      s.className = 'menu__sep';
      menu.appendChild(s);
      return;
    }
    const b = document.createElement('button');
    b.className = 'menu__item';
    b.innerHTML = (it.icon ? icon(it.icon) : '') + `<span>${esc(it.label)}</span>`;
    b.onclick = () => { closeMenu(); it.onClick && it.onClick(); };
    menu.appendChild(b);
  });
  layer.hidden = false;
  const w = menu.offsetWidth || 210;
  const vw = window.innerWidth;
  let left = align === 'left' ? rect.left : rect.right - w;
  left = Math.max(8, Math.min(left, vw - w - 8));
  let top = rect.bottom + 6;
  if (top + menu.offsetHeight > window.innerHeight - 8) top = Math.max(8, rect.top - menu.offsetHeight - 6);
  menu.style.left = left + 'px';
  menu.style.top = top + 'px';
  layer.onclick = (e) => { if (e.target === layer) closeMenu(); };
  return menu;
}
function closeMenu() {
  const layer = $('#menuLayer');
  if (!layer || layer.hidden) return;
  layer.hidden = true;
  layer.innerHTML = '';
}

/* ---------------- 波浪进度 ---------------- */
function setWavy(el, percent) {
  if (!el) return;
  el.style.setProperty('--v', Math.max(0, Math.min(100, percent)));
}

/* 波浪圆环：路径按 sin 波实时生成（64px 规格、厚度 6） */
function wavyRing(svgPath, opts) {
  const o = Object.assign({ r: 29, thickness: 6, amp: 1.8, waves: 9, speed: 1.4, arc: 0.72, value: null }, opts || {});
  const cx = 32, cy = 32;
  let t = 0, raf = 0;
  function frame() {
    t += 0.016 * o.speed;
    const steps = 168;
    const spanDeg = o.value == null ? 360 * o.arc : 360 * Math.max(0.002, Math.min(1, o.value / 100));
    let d = '';
    for (let i = 0; i <= steps; i++) {
      const p = i / steps;
      const ang = (-90 + p * spanDeg) * Math.PI / 180;
      const ripple = Math.sin(p * Math.PI * 2 * o.waves + t * Math.PI * 2) * o.amp;
      const rr = o.r + ripple;
      const x = cx + Math.cos(ang) * rr;
      const y = cy + Math.sin(ang) * rr;
      d += (i === 0 ? 'M' : 'L') + x.toFixed(2) + ' ' + y.toFixed(2);
    }
    svgPath.setAttribute('d', d);
    raf = requestAnimationFrame(frame);
  }
  frame();
  return () => cancelAnimationFrame(raf);
}

/* ---------------- 评分 ---------------- */
function starsHtml(rating, cls) {
  const r = Math.round((Number(rating) || 0) * 2) / 2;
  let out = '';
  for (let i = 1; i <= 5; i++) {
    const name = r >= i ? 'star' : (r >= i - 0.5 ? 'star_half' : 'star');
    const filled = r >= i - 0.5;
    out += `<span class="ms${filled ? ' fill' : ''}" style="opacity:${filled ? 1 : .34}">${ICON_CP[name]}</span>`;
  }
  return `<span class="stars ${cls || ''}">${out}</span>`;
}
function ratingBars(dist) {
  const d = dist || [0, 0, 0, 0, 0];
  const total = d.reduce((a, b) => a + b, 0) || 1;
  let out = '';
  for (let i = 5; i >= 1; i--) {
    const c = d[i - 1] || 0;
    out += `<div class="rating-bar"><span>${i}</span><div class="rating-bar__track"><div class="rating-bar__fill" style="width:${(c / total * 100).toFixed(1)}%"></div></div><span>${c}</span></div>`;
  }
  return out;
}

/* ---------------- 应用图标底板 ---------------- */
function appIconHtml(app, size) {
  const cls = 'appicon' + (size === 'lg' ? ' appicon--lg' : size === 'sm' ? ' appicon--sm' : '');
  if (app.icon) {
    return `<div class="${cls}"><img src="${attr(app.icon)}" alt="" loading="lazy" /></div>`;
  }
  const letter = (app.name || 'A').trim().charAt(0).toUpperCase();
  const bg = app.color || hashColor(app.name || 'app');
  return `<div class="${cls}" style="background:${attr(bg)}">${esc(letter)}</div>`;
}

/* ---------------- 空态 ---------------- */
function emptyHtml(iconName, title, sup, actionHtml) {
  return `<div class="empty">${icon(iconName || 'inbox')}
    <div class="empty__title">${esc(title || '这里什么都没有')}</div>
    ${sup ? `<div class="empty__sup">${esc(sup)}</div>` : ''}
    ${actionHtml || ''}</div>`;
}

/* ---------------- 复制 ---------------- */
async function copyText(text) {
  const t = String(text || '');
  if (!t) return false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(t);
      return true;
    }
  } catch (e) {}
  try {
    if (window.AndroidBridge && AndroidBridge.copy) { AndroidBridge.copy(t); return true; }
  } catch (e) {}
  const ta = document.createElement('textarea');
  ta.value = t;
  ta.style.cssText = 'position:fixed;left:-9999px;top:0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) {}
  document.body.removeChild(ta);
  return ok;
}

/* ---------------- 长按复制（顶部链接 / 地址） ---------------- */
function bindLongPress(node, getText) {
  let timer = 0;
  const start = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const ok = await copyText(getText());
      toast(ok ? '链接已复制' : '复制失败', '再试一次', () => bindLongPressCopy(getText()));
      if (navigator.vibrate) navigator.vibrate(12);
    }, 520);
  };
  const cancel = () => clearTimeout(timer);
  node.addEventListener('pointerdown', start);
  node.addEventListener('pointerup', cancel);
  node.addEventListener('pointerleave', cancel);
  node.addEventListener('pointercancel', cancel);
  node.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    copyText(getText()).then((ok) => toast(ok ? '链接已复制' : '复制失败'));
  });
}
function bindLongPressCopy(getText) {
  copyText(getText()).then((ok) => toast(ok ? '链接已复制' : '复制失败'));
}

/* ---------------- 主题 ---------------- */
function applyTheme(mode) {
  document.documentElement.setAttribute('data-theme', mode === 'auto'
    ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : mode);
  try { localStorage.setItem('gas.theme', mode); } catch (e) {}
}
function themeLabel(mode) {
  return mode === 'dark' ? '深色' : mode === 'light' ? '浅色' : '跟随系统';
}

/* ---------------- 简易 Markdown（README 渲染） ---------------- */
function renderMarkdown(md) {
  let s = String(md || '');
  if (!s) return '<p class="muted">暂无 README。</p>';
  s = s.replace(/<script[\s\S]*?<\/script>/gi, '');
  const blocks = [];
  s = s.replace(/```([\s\S]*?)```/g, (m, code) => {
    blocks.push('<pre><code>' + esc(code.replace(/^\n+/, '')) + '</code></pre>');
    return '\u0000B' + (blocks.length - 1) + '\u0000';
  });
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g, '<img alt="$1" src="$2" loading="lazy">');
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)[^)]*\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
  s = esc(s);
  s = s.replace(/^###### (.*)$/gm, '<h3>$1</h3>').replace(/^##### (.*)$/gm, '<h3>$1</h3>')
    .replace(/^#### (.*)$/gm, '<h3>$1</h3>').replace(/^### (.*)$/gm, '<h3>$1</h3>')
    .replace(/^## (.*)$/gm, '<h3>$1</h3>').replace(/^# (.*)$/gm, '<h3>$1</h3>');
  s = s.replace(/^\s*[-*+]\s+(.*)$/gm, '<li>$1</li>');
  s = s.replace(/(<li>[\s\S]*?<\/li>)/g, '<ul>$1</ul>');
  s = s.replace(/^\s*>\s?(.*)$/gm, '<blockquote>$1</blockquote>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.split(/\n{2,}/).map((p) => {
    if (/^\s*<(h3|ul|pre|blockquote|img)/.test(p.trim())) return p;
    if (/^\u0000B\d+\u0000$/.test(p.trim())) return p;
    return '<p>' + p.replace(/\n/g, '<br>') + '</p>';
  }).join('\n');
  s = s.replace(/\u0000B(\d+)\u0000/g, (m, i) => blocks[Number(i)]);
  return s;
}

/* ---------------- 骨架屏 ---------------- */
function skeletonList(n, h) {
  let out = '';
  for (let i = 0; i < (n || 4); i++) out += `<div class="skel" style="height:${h || 76}px"></div>`;
  return out;
}

/* ---------------- 品牌标记（带图标动画，非单字母） ---------------- */
let __lmSeq = 0;
function logoMark() {
  const id = 'lm' + (++__lmSeq);
  return `<span class="logo-mark"><svg viewBox="0 0 64 64" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFE1A3"/><stop offset="46%" stop-color="#F4A93A"/><stop offset="100%" stop-color="#B96A00"/>
    </linearGradient></defs>
    <rect x="1" y="1" width="62" height="62" rx="17" fill="url(#${id})"/>
    <g class="lm-bag" fill="none" stroke="#3B2500" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M16.5 24.5h31l-2.6 27.2a5.4 5.4 0 0 1-5.4 5H24.5a5.4 5.4 0 0 1-5.4-5z"/>
      <path d="M24.5 24.5v-5.6a7.5 7.5 0 0 1 15 0v5.6" stroke-width="2.7"/>
      <path class="lm-branch" d="M30 38.5v6.4M30 41.6h7.6a2 2 0 0 0 2-2v-3.8" stroke-width="2.6"/>
    </g>
    <circle class="lm-node" cx="30" cy="37" r="2.3" fill="#3B2500"/>
    <circle class="lm-node lm-node--2" cx="39.6" cy="34" r="2.3" fill="#3B2500"/>
  </svg></span>`;
}

/* ================= M3 Expressive 加载组件 =================
   规格唯一真源（设计稿 m.json）：
   circularProgress  size 48 / trackThickness 6 / variant filled / wavy true
   circularProgress  size 48 / trackThickness 6 / variant filled
   loadingIndicator  size 48 / variant filled
   palette amber / shape full / motion expressive / 深浅色 bothModes
   ========================================================= */
const M3_LOAD = { size: 48, thickness: 6, diameter: 34, waveDeg: 46, waveAmp: 1.1 };

/* 环：r = (48 - 6) / 2 = 21，圆心 24；波浪沿弧线做正弦扰动，波长 46°、振幅 1.1px（≈厚度 1/5） */
function ringArcD(start, sweep, phase, wavy, o) {
  const S = o.size, T = o.thickness, C = S / 2, R = (S - T) / 2;
  const steps = Math.max(20, Math.round(Math.abs(sweep)));
  const amp = wavy ? M3_LOAD.waveAmp * Math.min(1, Math.abs(sweep) / 14) : 0;
  const waves = Math.max(1, Math.abs(sweep) / M3_LOAD.waveDeg);
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const p = i / steps;
    const a = (start + sweep * p) * Math.PI / 180;
    const rr = R + Math.sin(p * Math.PI * 2 * waves + phase) * amp;
    d += (i ? 'L' : 'M') + (C + Math.cos(a) * rr).toFixed(2) + ' ' + (C + Math.sin(a) * rr).toFixed(2);
  }
  return d;
}

/* 一次性绘制（确定进度用；percent 传 0 表示清空） */
function wavyProgressRing(svgPath, percent, opts) {
  if (!svgPath) return;
  const o = Object.assign({ size: M3_LOAD.size, thickness: M3_LOAD.thickness, wavy: true }, opts || {});
  const pct = Math.max(0, Math.min(100, Number(percent) || 0));
  if (pct <= 0) { svgPath.setAttribute('d', ''); return; }
  svgPath.setAttribute('d', ringArcD(-90, Math.max(0.5, 360 * pct / 100), -Math.PI / 2, o.wavy, o));
}

/* 带波动的环（确定进度持续流动 / 不定长呼吸+旋转）。返回停止函数 */
function mountProgressRing(host, opts) {
  if (!host) return () => {};
  const o = Object.assign({ size: M3_LOAD.size, thickness: M3_LOAD.thickness, wavy: true, value: 0, indeterminate: false }, opts || {});
  const S = o.size, T = o.thickness, C = S / 2, R = (S - T) / 2;
  host.innerHTML = `<svg viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" aria-hidden="true">
    <circle cx="${C}" cy="${C}" r="${R}" fill="none" stroke="currentColor" stroke-opacity=".18" stroke-width="${T}"></circle>
    <path fill="none" stroke="currentColor" stroke-width="${T}" stroke-linecap="round" d=""></path></svg>`;
  const path = host.querySelector('path');
  const t0 = performance.now();
  let raf = 0;
  function frame(now) {
    const t = (now - t0) / 1000;
    if (o.indeterminate) {
      /* 弧长 26°→286° 呼吸（1.6s），整弧 1.4s/圈，相位持续滚动让波浪流动 */
      const grow = 0.5 - 0.5 * Math.cos(t * Math.PI * 2 / 1.6);
      const sweep = 26 + grow * 260;
      const start = -90 + (t * 360 / 1.4) % 360;
      path.setAttribute('d', ringArcD(start, sweep, -t * Math.PI * 2 * 0.9, o.wavy, o));
    } else {
      const sweep = Math.max(0.5, Math.min(1, Number(o.value) || 0) * 360);
      path.setAttribute('d', ringArcD(-90, sweep, -t * Math.PI * 2 / 1.1, o.wavy, o));
    }
    raf = requestAnimationFrame(frame);
  }
  frame(t0);
  return () => cancelAnimationFrame(raf);
}

/* loadingIndicator：超椭圆在 n=2（圆）与 n=5（圆角方）之间 morph，整形状同步旋转。
   48 容器内图形直径 34，实心、无缺口、无轨道。 */
function loadingIndicator(host, opts) {
  if (!host) return () => {};
  const o = Object.assign({ size: M3_LOAD.size, diameter: M3_LOAD.diameter, cycle: 2.2 }, opts || {});
  const S = o.size, C = S / 2, R = o.diameter / 2;
  host.innerHTML = `<svg viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" aria-hidden="true">
    <path fill="currentColor" d=""></path></svg>`;
  const path = host.querySelector('path');
  const t0 = performance.now();
  let raf = 0;
  function frame(now) {
    const t = (now - t0) / 1000;
    const cyc = (t % o.cycle) / o.cycle;
    const n = 2 + 3 * (0.5 - 0.5 * Math.cos(cyc * Math.PI * 2));   /* 2 → 5 → 2 */
    const rot = cyc * Math.PI * 2;
    const steps = 180;
    let d = '';
    for (let i = 0; i <= steps; i++) {
      const th = rot + (i / steps) * Math.PI * 2;
      const cs = Math.cos(th), sn = Math.sin(th);
      const k = 1 / Math.pow(Math.pow(Math.abs(cs), n) + Math.pow(Math.abs(sn), n), 1 / n);
      d += (i ? 'L' : 'M') + (C + cs * R * k).toFixed(2) + ' ' + (C + sn * R * k).toFixed(2);
    }
    path.setAttribute('d', d);
    raf = requestAnimationFrame(frame);
  }
  frame(t0);
  return () => cancelAnimationFrame(raf);
}