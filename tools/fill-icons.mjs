import fs from 'node:fs';
const base = 'C:/Users/DVD/Doubao/chats/2026-12-31/new-chat/git-app-store';
const ghSrc = fs.readFileSync(base + '/server/lib/github.js', 'utf8');
const fulls = [...ghSrc.matchAll(/full:\s*'([^']+)'/g)].map((m) => m[1]);
const p = base + '/server/lib/icons.json';
const m = JSON.parse(fs.readFileSync(p, 'utf8'));
for (const f of fulls) {
  if (!m[f]) m[f] = 'https://cdn.simpleicons.org/github'; // 开源项目占位（无可用品牌图标时）
}
for (const k of ['everettjf/PocketNT', 'NarYuki/Droidmony', 'weishu/iDroid', 'AndVM-Dev/AndVM']) {
  if (!m[k]) m[k] = 'https://cdn.simpleicons.org/android';
}
fs.writeFileSync(p, JSON.stringify(m, null, 2), 'utf8');
console.log('icons total', Object.keys(m).length);
