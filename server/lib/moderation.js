'use strict';
const BANNED = ['博彩', '赌博', '色情', '约炮', '加微信', '私聊我领', '代刷', '返利网', '刷单', '贷款秒批', '破解版下载', '外挂下载', '私彩'];
const SPAM_PATTERNS = [/https?:\/\/(?!github\.com|raw\.githubusercontent\.com)/i, /(.)\1{9,}/];

function score(text) {
  let risk = 0;
  const notes = [];
  const t = String(text || '');
  for (const w of BANNED) if (t.toLowerCase().includes(w.toLowerCase())) { risk += 100; notes.push('违规词:' + w); }
  for (const p of SPAM_PATTERNS) if (p.test(t)) { risk += 40; notes.push('疑似垃圾特征'); }
  if (t.trim().length < 4) { risk += 30; notes.push('内容过短'); }
  if (t.length > 1200) { risk += 20; notes.push('内容过长'); }
  const links = (t.match(/https?:\/\//g) || []).length;
  if (links > 2) { risk += 30; notes.push('链接过多'); }
  const upper = t.replace(/[^A-Z]/g, '').length / Math.max(t.length, 1);
  if (upper > 0.7 && t.length > 20) { risk += 20; notes.push('全大写刷屏'); }
  return { risk, notes };
}
function moderate({ rating, text }) {
  const { risk, notes } = score(text);
  if (risk >= 100) return { status: 'rejected', reason: '包含不允许的内容', risk, notes };
  if (risk >= 40) return { status: 'pending', reason: '需要人工复核', risk, notes };
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { status: 'pending', reason: '评分异常', risk, notes };
  return { status: 'approved', reason: '自动通过', risk, notes };
}
module.exports = { moderate, score };
