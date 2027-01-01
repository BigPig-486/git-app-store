const nodemailer = require('nodemailer');
const t = nodemailer.createTransport({
  host: 'smtp.163.com', port: 465, secure: true,
  auth: { user: 'your-account@163.com', pass: 'YOUR_163_SMTP_AUTH_CODE' }
});
t.verify().then(() => console.log('VERIFY OK')).then(() => t.sendMail({
  from: '"Git App-Store" <your-account@163.com>',
  to: 'your-account@163.com',
  subject: 'Your verification code',
  html: '<p>Git App-Store 验证码 / Verification code: <b>123456</b></p>'
})).then(i => console.log('SENT', i.response)).catch(e => console.log('FAIL', e.code, e.response || e.message));
