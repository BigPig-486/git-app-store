import fs from 'node:fs';
const p = 'C:/Users/DVD/Doubao/chats/2026-12-31/new-chat/git-app-store/server/lib/icons.json';
const m = JSON.parse(fs.readFileSync(p, 'utf8'));
for (const k of ['everettjf/PocketNT', 'NarYuki/Droidmony', 'weishu/iDroid', 'AndVM-Dev/AndVM']) {
  if (!m[k]) m[k] = 'https://cdn.simpleicons.org/android';
}
fs.writeFileSync(p, JSON.stringify(m, null, 2), 'utf8');
console.log('icons total', Object.keys(m).length);
