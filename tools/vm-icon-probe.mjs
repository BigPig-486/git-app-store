// 列出候选仓库中所有 icon/logo 文件，供人工挑选真实应用图标
const repos = ['everettjf/PocketNT', 'NarYuki/Droidmony', 'weishu/iDroid', 'AndVM-Dev/AndVM'];
import fs from 'node:fs';

async function tree(full) {
  for (const br of ['main', 'master']) {
    try {
      const r = await fetch(`https://ungh.cc/repos/${full}/files/${br}`, { signal: AbortSignal.timeout(20000) });
      if (!r.ok) continue;
      const j = await r.json();
      if (j && j.files) return { branch: br, files: j.files };
    } catch (e) { }
  }
  return null;
}

(async () => {
  const out = {};
  for (const full of repos) {
    const t = await tree(full);
    if (!t) { console.log(full, 'NO TREE'); continue; }
    const cand = t.files.filter(f => /(icon|logo|launcher|brand|avatar|splash)/i.test(f.path) && /\.(png|ico|jpg|jpeg|webp|svg)$/i.test(f.path));
    out[full] = { branch: t.branch, cand };
    console.log('\n==', full, 'branch=' + t.branch, 'files=' + t.files.length, 'cand=' + cand.length);
    cand.sort((a, b) => b.size - a.size).slice(0, 18).forEach(f => console.log('   ', f.size, f.path));
  }
  fs.writeFileSync('tools/vm-icon-candidates.json', JSON.stringify(out, null, 1));
})();
