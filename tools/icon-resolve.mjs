// 解析每个 GitHub 应用的真实图标：优先仓库内图标文件（jsdelivr gcore 镜像），其次 simple-icons / iconify
import fs from 'node:fs';
import path from 'node:path';

import { fileURLToPath } from 'node:url';

const PROJ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ghSrc = fs.readFileSync(path.join(PROJ, 'server/lib/github.js'), 'utf8');
const fulls = [...ghSrc.matchAll(/full:\s*'([^']+)'/g)].map((m) => m[1]);
const seedByFull = {};
for (const m of ghSrc.matchAll(/\{[^{}]*full:\s*'([^']+)'[^{}]*\}/g)) {
  const full = m[1];
  const cat = /category:\s*'([^']+)'/.exec(m[0]);
  seedByFull[full] = { category: cat ? cat[1] : '' };
}

let fallback = {};
try { fallback = JSON.parse(fs.readFileSync(path.join(PROJ, 'server/lib/icons.json'), 'utf8')); } catch {}

// 手工 slug 表（来自 tools/icon-slugs.ps1，已被 CDN 校验过）
const manualSlug = {};
try {
  const ps = fs.readFileSync(path.join(PROJ, 'tools/icon-slugs.ps1'), 'utf8');
  for (const m of ps.matchAll(/'([^'\s]+\/[^'\s]+)'\s*=\s*'([^']+)'/g)) manualSlug[m[1]] = m[2];
} catch {}

const CDN = 'https://gcore.jsdelivr.net/gh/';

const NAME_SCORE = [
  [/^ic_launcher\.png$/, 14], [/^icon\.png$/, 12], [/^appicon\.png$/, 12], [/^app-icon\.png$/, 12],
  [/^icon\.svg$/, 13], [/^logo\.svg$/, 10], [/^icon_\d+\.png$/, 12], [/^icon@2x\.png$/, 11],
  [/^logo\.png$/, 10], [/^app\.png$/, 9], [/^icon\.ico$/, 9], [/^logo\.ico$/, 8],
  [/^icon\.jpg$/, 6], [/^logo\.jpg$/, 6], [/^application\.png$/, 8], [/^brand\.png$/, 8],
  [/^icon-\d+\.png$/, 11], [/^appicon\.svg$/, 11], [/^favicon\.png$/, 2],
];

function scorePath(p, category, full) {
  const lower = p.toLowerCase();
  const parts = lower.split('/');
  const base = parts[parts.length - 1];
  const stem = base.replace(/\.[a-z0-9]+$/, '');
  const repoName = (full || '').split('/')[1].toLowerCase().replace(/[-_](desktop|app|client|gui|qt|ts|android|web|core|menu|one|meet|pdf)$/, '');
  let score = 0;
  let hit = false;
  for (const [re, s] of NAME_SCORE) { if (re.test(base)) { score += s; hit = true; break; } }
  if (!hit) {
    const allowed = new Set(['icon', 'logo', 'appicon', 'app-icon', 'app_icon', 'application', 'brand', 'ic_launcher', 'app']);
    if (allowed.has(stem) && /\.(png|webp|svg|ico)$/.test(base)) { score += 9; hit = true; }
    else if (/^ic_launcher/.test(stem) && /\.(png|webp)$/.test(base)) { score += 12; hit = true; }
    else if (repoName.length >= 3 && stem === repoName && /\.(png|svg|webp|ico)$/.test(base)) { score += 10; hit = true; }
  }
  if (!hit) return -1;
  if (/\.xml$/i.test(base)) return -1;
  // 深目录里的图标多半是文档/子模块图标，不作为应用图标
  if (parts.length > 4 && !/ic_launcher/.test(base)) return -1;
  if (/favicon/.test(lower)) return -1;
  if (/screenshot|sample|example|test|mock|template|vintage|banner|wordmark|avatar/.test(lower)) score -= 30;
  if (/node_modules|third_party/.test(lower)) return -1;
  if (/(^|\/)extensions?\//.test(lower)) return -1;
  if (/(^|\/)plugins?\//.test(lower)) return -1;
  if (/(^|\/)modules?\//.test(lower)) return -1;
  if (/(^|\/)themes?\//.test(lower)) score -= 12;
  if (/mipmap-xxxhdpi/.test(lower)) score += 6;
  else if (/mipmap-xxhdpi/.test(lower)) score += 4;
  if (/\/icons?\//.test(lower)) score += 2;
  if (/\/assets\//.test(lower)) score += 1;
  if (/\/docs?\//.test(lower)) score -= 3;
  if (/sphinx|mkdocs|website|site\//.test(lower)) score -= 2;
  score -= Math.max(0, parts.length - 3) * 0.6;
  if (category === '虚拟机' || category === '手机工具') { if (/ic_launcher/.test(lower)) score += 4; }
  return score;
}

async function fetchJson(url, ms = 12000) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { 'user-agent': 'GitAppStore/1.2' } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const text = await r.text();
  if (text.length > 6_000_000) throw new Error('too big');
  return JSON.parse(text);
}

async function branchOf(full) {
  try {
    const meta = await fetchJson(`https://ungh.cc/repos/${full}`, 9000);
    return (meta.repo && (meta.repo.defaultBranch || meta.repo.default_branch)) || 'main';
  } catch { return 'main'; }
}

async function repoIcon(full, category) {
  const branch = await branchOf(full);
  let tree = null;
  try { tree = await fetchJson(`https://ungh.cc/repos/${full}/files/${branch}`, 15000); }
  catch { try { tree = await fetchJson(`https://ungh.cc/repos/${full}/files`, 15000); } catch { return null; } }
  const files = (tree.files || []).filter((f) => f.type !== 'tree' && !/\.(txt|md|json|yml|yaml)$/i.test(f.path));
  let best = null;
  for (const f of files) {
    const s = scorePath(f.path, category, full);
    if (s > 0 && (!best || s > best.s)) best = { s, p: f.path };
  }
  if (!best || best.s < 4) return null;
  return { url: `${CDN}${full}@${branch}/${best.p.split('/').map(encodeURIComponent).join('/')}`, score: best.s, path: best.p };
}

function guessSlug(full) {
  const name = full.split('/')[1].toLowerCase();
  return name.replace(/[-_](desktop|app|client|gui|qt|ts|android|web|core|menu|one|meet|pdf)$/, '').replace(/[^a-z0-9]/g, '');
}

const results = {};
const list = [...new Set(fulls)];
let idx = 0;
async function worker() {
  while (idx < list.length) {
    const full = list[idx++];
    const category = (seedByFull[full] && seedByFull[full].category) || '';
    let out = { url: '', src: 'none', path: '' };
    let repoHit = null;
    try { repoHit = await repoIcon(full, category); } catch {}
    let si = null;
    const prev = fallback[full] || '';
    const cands = [];
    if (manualSlug[full]) cands.push('https://cdn.simpleicons.org/' + manualSlug[full]);
    if (prev.startsWith('https://cdn.simpleicons.org/')) cands.push(prev);
    cands.push('https://cdn.simpleicons.org/' + guessSlug(full));
    for (const c of [...new Set(cands)]) {
      for (let attempt = 0; attempt < 3 && !si; attempt++) {
        try {
          const r = await fetch(c, { method: 'HEAD', signal: AbortSignal.timeout(9000) });
          if (r.ok) si = c;
        } catch {}
        if (!si) await new Promise((r) => setTimeout(r, 350));
      }
      if (si) break;
    }
    if (repoHit && repoHit.score >= 12) out = { url: repoHit.url, src: 'repo', path: repoHit.path };
    else if (si) out = { url: si, src: 'simpleicons', path: '' };
    else if (repoHit) out = { url: repoHit.url, src: 'repo-weak', path: repoHit.path };
    else {
      // iconify 精准搜索兜底（logos 真实品牌 → devicon → simple-icons）
      const q = guessSlug(full).replace(/[^a-z0-9]/g, '');
      if (q.length >= 3) {
        try {
          const s = await fetch(`https://api.iconify.design/search?query=${encodeURIComponent(q)}&limit=30`, { signal: AbortSignal.timeout(12000) });
          if (s.ok) {
            const j = await s.json();
            const icons = j.icons || [];
            for (const pref of ['logos', 'devicon', 'simple-icons', 'skill-icons', 'selfhst']) {
              const hitI = icons.find((x) => x.startsWith(pref + ':'));
              if (hitI) {
                const [pre, nm] = hitI.split(':');
                out = { url: `https://api.iconify.design/${pre}/${nm}.svg`, src: 'iconify:' + pre, path: '' };
                break;
              }
            }
          }
        } catch {}
      }
    }
    results[full] = out;
    process.stdout.write('.');
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
console.log('');

const finalMap = {};
const stats = {};
for (const [k, v] of Object.entries(results)) {
  if (v.url) finalMap[k] = v.url;
  stats[v.src] = (stats[v.src] || 0) + 1;
}
fs.writeFileSync(path.join(PROJ, 'server/lib/icons.json'), JSON.stringify(finalMap, null, 2), 'utf8');
fs.writeFileSync(path.join(PROJ, 'server/lib/icons-meta.json'), JSON.stringify(results, null, 2), 'utf8');
console.log('resolved', Object.keys(finalMap).length, '/', list.length, JSON.stringify(stats));
console.log('未解析:', Object.entries(results).filter(([, v]) => !v.url).map(([k]) => k).join(', '));
