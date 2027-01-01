'use strict';
const nodemailer = require('nodemailer');
const { load } = require('./db');

let transporter = null;
let lastError = null;

function cfg() {
  const m = load().settings.mail || {};
  const port = Number(m.port || 465);
  return { host: m.host || 'smtp.163.com', port, secure: port === 465, user: m.user, pass: m.pass, from: m.from || 'Git App-Store' };
}
function getTransport() {
  const c = cfg();
  if (!c.user || !c.pass) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: c.host, port: c.port, secure: c.secure,
      auth: { user: c.user, pass: c.pass },
      pool: true, maxConnections: 2, connectionTimeout: 15000
    });
  }
  return transporter;
}
function resetTransport() { transporter = null; }

const wrap = (html) => `<!doctype html><html><body style="margin:0;padding:0;background:#FFF8F0;font-family:Roboto,'PingFang SC','Microsoft YaHei',Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFF8F0;padding:28px 12px">
<tr><td align="center">
<table role="presentation" width="100%" style="max-width:520px;background:#FFFFFF;border-radius:28px;box-shadow:0 2px 12px rgba(0,0,0,.08);overflow:hidden">
<tr><td style="background:linear-gradient(135deg,#FFC24B,#FF9500);padding:22px 26px;color:#2B1B00">
<div style="font-size:20px;font-weight:700;letter-spacing:.2px">Git App-Store</div>
<div style="font-size:12px;opacity:.8;margin-top:2px">开源应用商店 / Open-source App Store</div>
</td></tr>
<tr><td style="padding:26px">${html}</td></tr>
<tr><td style="padding:0 26px 22px;color:#7A6A55;font-size:12px;line-height:1.7">
此邮件由 Git App-Store 自动发送，请勿直接回复。<br/>
This message was sent automatically by Git App-Store. Please do not reply.
</td></tr>
</table></td></tr></table></body></html>`;

function codeEmail(code, purpose) {
  const zh = purpose === 'reset' ? '重置密码' : '注册账号';
  const en = purpose === 'reset' ? 'reset your password' : 'finish your sign-up';
  return wrap(`
<div style="font-size:16px;font-weight:700;color:#241A00;margin-bottom:10px">你的验证码 / Your verification code</div>
<div style="font-size:14px;color:#4C4436;line-height:1.8">
你好！你正在<strong>${zh}</strong>，请在 10 分钟内输入下面的验证码完成验证。<br/>
Hello! You are trying to ${en}. Enter the code below within 10 minutes to verify.
</div>
<div style="margin:22px 0;text-align:center">
<div style="display:inline-block;font-size:34px;letter-spacing:10px;font-weight:800;color:#8A5100;background:#FFDEA3;border-radius:20px;padding:14px 26px 14px 36px">${code}</div>
</div>
<div style="font-size:13px;color:#6B5D48;line-height:1.8">
· 验证码 10 分钟内有效，仅可使用一次。<br/>
· The code expires in 10 minutes and can be used only once.<br/>
· 如果这不是你本人的操作，请忽略本邮件。<br/>
· If this was not you, please ignore this email.
</div>`);
}

async function sendCode(email, code, purpose) {
  const t = getTransport();
  if (!t) { lastError = '邮件服务未配置'; return { ok: false, error: lastError }; }
  try {
    const info = await t.sendMail({
      from: `"Git App-Store" <${cfg().user}>`,
      to: email,
      subject: 'Your verification code',
      html: codeEmail(code, purpose),
      text: `Git App-Store 验证码 / verification code: ${code} (10 分钟内有效 / valid 10 minutes)`
    });
    lastError = null;
    return { ok: true, response: info.response };
  } catch (e) {
    lastError = e.message;
    resetTransport();
    return { ok: false, error: e.message };
  }
}

async function sendMail(to, subject, html) {
  const t = getTransport();
  if (!t) return { ok: false, error: '邮件服务未配置' };
  try {
    const r = await t.sendMail({ from: `"Git App-Store" <${cfg().user}>`, to, subject, html: wrap(html) });
    return { ok: true, response: r.response };
  } catch (e) {
    resetTransport();
    return { ok: false, error: e.message };
  }
}

async function verify() {
  const t = getTransport();
  if (!t) return { ok: false, error: '邮件服务未配置' };
  try { await t.verify(); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; }
}

module.exports = { sendCode, sendMail, verify, getLastError: () => lastError };
