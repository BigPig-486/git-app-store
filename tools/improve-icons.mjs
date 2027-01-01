// 第二轮图标精修：优先使用仓库内的彩色位图图标（png/ico/webp），
// 单色 simpleicons 只有在仓库确实没有彩色图标时才保留。
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const META = path.join(ROOT, 'server/lib/icons-meta.json');
const ICONS = path.join(ROOT, 'server/lib/icons.json');

const MANUAL = {
  'everettjf/PocketNT': 'https://gcore.jsdelivr.net/gh/everettjf/PocketNT@main/site/static/icon-180.png',
  'NarYuki/Droidmony': 'https://gcore.jsdelivr.net/gh/NarYuki/Droidmony@main/harmony/AppScope/resources/base/media/app_icon.png',
  'AndVM-Dev/AndVM': 'https://api.iconify.design/logos/android-icon.svg',
  'weishu/iDroid': 'https://api.iconify.design/logos/android-icon.svg',
};

const meta = JSON.parse(fs.readFileSync(META, 'utf8'));
const icons = JSON.parse(fs.readFileSync(ICONS, 'utf8'));

const BAD = /(favicon|screenshot|screen_?shot|preview|demo|sample|test|docs?\/|example|template|badge|banner|splash|background|wallpaper|store\/|marketing|social|watermark)/i;
const GOOD_NAME = /^(icon|logo|appicon|app-icon|app_icon|application|brand|ic_launcher|ic-launcher|icon-?512|icon-?256|icon-?180|icon-?192|logo-?512)([-_.]|\.)/i;

function score(p, size) {
  const low = p.toLowerCase();
  if (BAD.test(low)) return -99;
  if (/\.(xml|webp?|jpe?g|png|ico)$/i.test(p) === false) return -99;
  if (/\.xml$/i.test(p)) return -99;
  let s = 0;
  if (/ic_launcher/i.test(low) && /\.png$/i.test(low)) s += 8;
  if (/mipmap-xxxhdpi|mipmap-xxhdpi|drawable-xxxhdpi/i.test(low)) s += 6;
  if (GOOD_NAME.test(path.posix.basename(low))) s += 6;
  const depth = low.split('/').length - 1;
  s += Math.max(0, 5 - depth);
  if (/\.png$/i.test(low)) s += 4;
  else if (/\.ico$/i.test(low)) s += 3;
  else if (/\.(jpg|jpeg)$/i.test(low)) s += 1;
  else if (/\.webp$/i.test(low)) s += 2;
  if (size > 40000) s += 3;
  else if (size > 8000) s += 2;
  else if (size > 2500) s += 1;
  else s -= 3;
  if (/extensions?\/|plugins?\/|modules?\/|tools?\//i.test(low)) s -= 8;
  return s;
}

async function tree(full) {
  for (const br of ['main', 'master']) {
    try {
      const r = await fetch(`https://ungh.cc/repos/${full}/files/${br}`, { signal: AbortSignal.timeout(20000) });
      if (!r.ok) continue;
      const j = await r.json();
      if (j && Array.isArray(j.files) && j.files.length) return { branch: br, files: j.files };
    } catch (e) { }
  }
  return null;
}

const targets = Object.entries(meta)
  .filter(([full, m]) => !MANUAL[full] && ['simpleicons', 'repo-weak', 'none', 'iconify'].includes(String(m.src).split(':')[0]))
  .map(([full]) => full);

console.log('需要精修的仓库数：', targets.length);

let changed = 0;
for (const full of targets) {
  const t = await tree(full);
  if (!t) { console.log('  skip(no tree)', full); continue; }
  let best = null;
  for (const f of t.files) {
    const s = score(f.path, f.size || 0);
    if (s > 0 && (!best || s > best.s)) best = { s, path: f.path, size: f.size };
  }
  if (!best) { console.log('  keep(no raster)', full, meta[full].src); continue; }
  const url = `https://gcore.jsdelivr.net/gh/${full}@${t.branch}/${best.path.split('/').map(encodeURIComponent).join('/')}`;
  icons[full] = url;
  meta[full] = { src: 'repo', path: best.path, branch: t.branch, score: best.s };
  changed++;
  console.log('  upgrade', full, '->', best.path, 'score=' + best.s);
}

for (const [full, url] of Object.entries(MANUAL)) {
  icons[full] = url;
  meta[full] = { src: 'manual', path: url };
}

fs.writeFileSync(ICONS, JSON.stringify(icons, null, 1));
fs.writeFileSync(META, JSON.stringify(meta, null, 1));
console.log('完成，升级', changed, '条，总数', Object.keys(icons).length);
