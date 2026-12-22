/**
 * 2週おき自動取得の知らせメール（Gmail SMTP・curl で送る）。
 * 送る前に outbox/ に置き、送れたら消す。送れなかった分は次の実行で送り直す。
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

function loadEnv(file) {
  const env = {};
  if (!fs.existsSync(file)) return env;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
  }
  return env;
}

function queue(outbox, env, subject, body) {
  if (!env.MAIL_USER) throw new Error('.env に MAIL_USER が無い');
  fs.mkdirSync(outbox, { recursive: true });
  const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
  const eml = [
    `From: ${env.MAIL_USER}`,
    `To: ${env.NOTIFY_TO || env.MAIL_USER}`,
    `Subject: =?UTF-8?B?${b64(subject)}?=`,
    `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64(body).replace(/.{76}/g, '$&\r\n'),
    '',
  ].join('\r\n');
  const file = path.join(outbox, `${Date.now()}.eml`);
  fs.writeFileSync(file + '.tmp', eml);
  fs.renameSync(file + '.tmp', file);
}

function sendFile(file, env) {
  const pass = (env.MAIL_APP_PASSWORD || '').replace(/ /g, '');
  if (!env.MAIL_USER || !pass) throw new Error('.env に MAIL_USER と MAIL_APP_PASSWORD が無い');
  const q = (s) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
  // パスワードを引数に出さないよう、設定は標準入力で渡す
  const conf = [
    'url = "smtps://smtp.gmail.com:465"',
    `user = ${q(`${env.MAIL_USER}:${pass}`)}`,
    `mail-from = ${q(env.MAIL_USER)}`,
    `mail-rcpt = ${q(env.NOTIFY_TO || env.MAIL_USER)}`,
    `upload-file = ${q(file)}`,
  ].join('\n');
  let error = '';
  for (let i = 1; i <= 3; i++) {
    const r = spawnSync('/usr/bin/curl', ['-sS', '--max-time', '40', '-K', '-'],
      { input: conf, encoding: 'utf8', timeout: 50000, killSignal: 'SIGKILL' });
    if (r.status === 0) return;
    error = (r.stderr || (r.error && r.error.message) || `終了コード ${r.status}`).trim();
    if (r.status === 67) break; // 認証エラーはやり直しても同じ
  }
  throw new Error(error);
}

/** たまっている分を全部送る。1通でも送れなければ false（その分は outbox に残る） */
function flush(outbox, env, send = sendFile) {
  if (!fs.existsSync(outbox)) return true;
  let ok = true;
  for (const name of fs.readdirSync(outbox).filter((f) => f.endsWith('.eml')).sort()) {
    const file = path.join(outbox, name);
    try {
      send(file, env);
      fs.unlinkSync(file);
    } catch (e) {
      console.error(`メールを送れんかった（次回送り直す）: ${name}: ${e.message}`);
      ok = false;
    }
  }
  return ok;
}

module.exports = { loadEnv, queue, flush };
