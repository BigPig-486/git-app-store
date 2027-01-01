// 严格版图标精修：只有高置信的彩色位图图标才覆盖单色品牌图标。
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
  'sumatrapdfreader/sumatrapdf': 'https://gcore.jsdelivr.net/gh/sumatrapdfreader/sumatrapdf@master/src/gfx/appx/SumatraLogo310x310.png',
  'Open-Shell/Open-Shell-Menu': 'https://gcore.jsdelivr.net/gh/Open-Shell/Open-Shell-Menu@master/Src/Setup/OpenShell.ico',
  'handbrake/HandBrake': 'https://cdn.simpleicons.org/handbrake',
  'musescore/MuseScore': 'https://cdn.simpleicons.org/musescore',
};

const meta = JSON.parse(fs.readFileSync(META, 'utf8'));
const icons = JSON.parse(fs.readFileSync(ICONS, 'utf8'));

const BAD = /(favicon|screenshot|screen_?shot|preview|demo|sample|example|badge|banner|splash|background|wallpaper|marketing|social|watermark|og-image|architecture|bower|twain|doc\/|docs\/|help\/|test|template|node_modules)/i;
const STEM_OK = /^(icon|logo|appicon|app-icon|app_icon|application|brand|launch|ic_launcher|icon[-_.]?\d+|logo[-_.]?\d+|icon[-_.]?512|logo[-_.]?512)$/i;

function strictScore(p, size, repoName) {
  const low = p.toLowerCase();
  const base = path.posix.basename(low);
  const stem = base.replace(/\.[a-z0-9]+$/, '');
  if (!/\.(png|ico|webp|jpg|jpeg)$/.test(low)) return -99;
  if (BAD.test(low)) return -99;
  if (size < 3000) return -99;
  const depth = low.split('/').length - 1;
  let s = 0;
  const isLauncher = /^ic_launcher/.test(stem) || /ic_launcher/.test(base);
  if (!STEM_OK.test(stem) && !isLauncher && stem !== repoName.toLowerCase()) return -99;
  s += 8;
  if (isLauncher) s += 6;
  if (/mipmap-xxxhdpi|mipmap-xxhdpi|drawable-xxxhdpi/.test(low)) s += 5;
  if (/\.png$/.test(low)) s += 4;
  else if (/\.ico$/.test(low)) s += 2;
  if (size > 40000) s += 3;
  else if (size > 10000) s += 2;
  s += Math.max(0, 4 - depth);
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

for (const [full, url] of Object.entries(MANUAL)) {
  icons[full] = url;
  meta[full] = { src: 'manual', path: url };
}

const targets = Object.entries(meta)
  .filter(([full, m]) => !MANUAL[full] && !String(m.src).startsWith('repo'))
  .map(([full]) => full);

console.log('候选精修仓库数：', targets.length);
let changed = 0;

for (const full of targets) {
  const t = await tree(full);
  if (!t) continue;
  const repoName = full.split('/')[1];
  let best = null;
  for (const f of t.files) {
    const s = strictScore(f.path, f.size || 0, repoName);
    if (s > 0 && (!best || s > best.s)) best = { s, path: f.path };
  }
  if (!best) continue;
  const url = `https://gcore.jsdelivr.net/gh/${full}@${t.branch}/${best.path.split('/').map(encodeURIComponent).join('/')}`;
  icons[full] = url;
  meta[full] = { src: 'repo', path: best.path, branch: t.branch, score: best.s };
  changed++;
  console.log('  +', full, '->', best.path, best.s);
}

fs.writeFileSync(ICONS, JSON.stringify(icons, null, 1));
fs.writeFileSync(META, JSON.stringify(meta, null, 1));
console.log('严格升级', changed, '条');
