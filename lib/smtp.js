// Trimite un email printr-un server SMTP, fără pachete în plus.
// Merge cu Gmail (smtp.gmail.com, port 465, parolă de aplicație), cu serverul de la hosting sau cu Brevo / Mailgun.
//   secure: 'ssl'      conexiune criptată de la început (de obicei portul 465)
//           'starttls' conexiune care trece pe criptat după EHLO (de obicei portul 587)
//           'plain'    necriptat, doar pentru teste locale

import net from 'node:net';
import tls from 'node:tls';
import os from 'node:os';
import crypto from 'node:crypto';

const b64 = (s) => Buffer.from(String(s), 'utf8').toString('base64');
// Subiect cu diacritice: encoded-word, pe bucăți scurte.
const encodeHeader = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`);
const addr = (s) => String(s).match(/<([^>]+)>/)?.[1] || String(s).trim();
const fromHeader = (s) => {
  const m = String(s).match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  return m && m[1] ? `${encodeHeader(m[1].replace(/^"|"$/g, ''))} <${m[2]}>` : addr(s);
};
const clean = (s) => String(s).replace(/[\r\n]+/g, ' ');

export function buildMessage({ from, to, subject, text, replyTo, date = new Date() }) {
  const domain = addr(from).split('@')[1] || 'localhost';
  const body = b64(text).replace(/.{76}/g, '$&\r\n');
  const lines = [
    `From: ${fromHeader(clean(from))}`,
    `To: ${clean(to)}`,
    ...(replyTo ? [`Reply-To: ${clean(replyTo)}`] : []),
    `Subject: ${encodeHeader(clean(subject))}`,
    `Date: ${date.toUTCString().replace('GMT', '+0000')}`,
    `Message-ID: <${crypto.randomBytes(12).toString('hex')}@${domain}>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    body,
  ];
  return lines.join('\r\n');
}

// Citește răspunsurile serverului: o linie „250-...” continuă, „250 ...” încheie.
function reader(socket) {
  let buf = '';
  let waiting = null;
  const queue = [];
  const take = () => {
    const lines = buf.split('\r\n');
    for (let i = 0; i < lines.length - 1; i++) {
      if (/^\d{3} /.test(lines[i]) || /^\d{3}$/.test(lines[i])) {
        const block = lines.slice(0, i + 1);
        buf = lines.slice(i + 1).join('\r\n');
        return { code: Number(block[i].slice(0, 3)), text: block.map((l) => l.slice(4)).join('\n') };
      }
    }
    return null;
  };
  const onData = (d) => {
    buf += d.toString('utf8');
    let r;
    while ((r = take())) {
      if (waiting) {
        const w = waiting;
        waiting = null;
        w.resolve(r);
      } else queue.push(r);
    }
  };
  const onErr = (e) => waiting && (waiting.reject(e), (waiting = null));
  socket.on('data', onData);
  socket.on('error', onErr);
  socket.on('close', () => onErr(new Error('Serverul de email a închis conexiunea.')));
  return {
    next: () => (queue.length ? Promise.resolve(queue.shift()) : new Promise((resolve, reject) => (waiting = { resolve, reject }))),
    detach: () => {
      socket.off('data', onData);
      socket.off('error', onErr);
    },
  };
}

export async function sendSmtp(cfg, msg, { timeout = 20000 } = {}) {
  const { host, port, secure = port === 465 ? 'ssl' : 'starttls', user, pass, rejectUnauthorized = true } = cfg;
  let socket = await new Promise((resolve, reject) => {
    const s = secure === 'ssl' ? tls.connect({ host, port, servername: host, rejectUnauthorized }) : net.connect({ host, port });
    s.setTimeout(timeout, () => s.destroy(new Error('Serverul de email nu răspunde.')));
    s.once(secure === 'ssl' ? 'secureConnect' : 'connect', () => resolve(s));
    s.once('error', reject);
  });
  let r = reader(socket);
  const expect = async (codes, what) => {
    const res = await r.next();
    if (!codes.includes(res.code)) throw new Error(`${what}: ${res.code} ${res.text}`.slice(0, 300));
    return res;
  };
  const cmd = async (line, codes, what) => {
    socket.write(`${line}\r\n`);
    return expect(codes, what);
  };
  try {
    await expect([220], 'Salut');
    const name = os.hostname().replace(/[^A-Za-z0-9.-]/g, '') || 'localhost';
    let ehlo = await cmd(`EHLO ${name}`, [250], 'EHLO');
    if (secure === 'starttls') {
      if (!/STARTTLS/i.test(ehlo.text)) throw new Error('Serverul nu știe STARTTLS. Folosește portul 465.');
      await cmd('STARTTLS', [220], 'STARTTLS');
      r.detach();
      socket = await new Promise((resolve, reject) => {
        const s = tls.connect({ socket, servername: host, rejectUnauthorized }, () => resolve(s));
        s.once('error', reject);
      });
      socket.setTimeout(timeout, () => socket.destroy(new Error('Serverul de email nu răspunde.')));
      r = reader(socket);
      ehlo = await cmd(`EHLO ${name}`, [250], 'EHLO');
    }
    if (user) {
      if (/AUTH[^\n]*PLAIN/i.test(ehlo.text)) {
        await cmd(`AUTH PLAIN ${Buffer.from(`\0${user}\0${pass}`, 'utf8').toString('base64')}`, [235], 'Autentificare');
      } else {
        await cmd('AUTH LOGIN', [334], 'Autentificare');
        await cmd(b64(user), [334], 'Autentificare');
        await cmd(b64(pass), [235], 'Autentificare');
      }
    }
    await cmd(`MAIL FROM:<${addr(msg.from)}>`, [250], 'Expeditor');
    await cmd(`RCPT TO:<${addr(msg.to)}>`, [250, 251], 'Destinatar');
    await cmd('DATA', [354], 'DATA');
    const data = buildMessage(msg).replace(/^\./gm, '..');
    await cmd(`${data}\r\n.`, [250], 'Trimitere');
    socket.write('QUIT\r\n');
  } finally {
    socket.end();
  }
}
