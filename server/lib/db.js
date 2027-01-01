'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const EMPTY = {
  users: [], sessions: {}, codes: {}, reviews: [], catalog: [],
  settings: {
    siteName: 'Git App-Store', adminEmails: [], githubToken: '',
    // 发信邮箱：优先取环境变量，其次后台设置（真实凭据只放本地 data/db.json，不入库）
    mail: {
      user: process.env.SMTP_USER || '', pass: process.env.SMTP_PASS || '',
      host: process.env.SMTP_HOST || 'smtp.163.com', port: Number(process.env.SMTP_PORT || 465), from: 'Git App-Store'
    },
    clientVersion: { android: '1.0.0', desktop: '1.0.0', web: '1.0.0' },
    autoApproveReviews: true,
    /* 验证码覆盖：开启后除真实邮件验证码外，还接受这个固定验证码（调试/自用） */
    devCode: { enabled: false, code: '666666' }
  },
  stats: { visits: 0, downloads: 0 }
};

let db = null;
function load() {
  if (db) return db;
  try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch (e) { db = JSON.parse(JSON.stringify(EMPTY)); }
  for (const k of Object.keys(EMPTY)) if (!(k in db)) db[k] = JSON.parse(JSON.stringify(EMPTY[k]));
  for (const k of Object.keys(EMPTY.settings)) if (!(k in db.settings)) db.settings[k] = EMPTY.settings[k];
  return db;
}
let timer = null;
function save() { if (timer) clearTimeout(timer); timer = setTimeout(saveNow, 120); }
function saveNow() {
  timer = null;
  try {
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 1));
    fs.renameSync(tmp, DB_FILE);
  } catch (e) { console.error('[db] save failed', e.message); }
}
const id = (p) => p + crypto.randomBytes(6).toString('hex');
function hashPassword(password, salt) {
  const s = salt || crypto.randomBytes(12).toString('hex');
  return { salt: s, hash: crypto.scryptSync(String(password), s, 32).toString('hex') };
}
function checkPassword(password, salt, hash) {
  const h = crypto.scryptSync(String(password), salt, 32).toString('hex');
  try { return crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(hash, 'hex')); } catch (e) { return false; }
}
function isAdmin(user) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const list = (load().settings.adminEmails || []).map((e) => e.toLowerCase());
  return list.includes(user.email.toLowerCase());
}
module.exports = { load, save, saveNow, id, hashPassword, checkPassword, isAdmin, DATA_DIR, DB_FILE, UPLOAD_DIR };
