// Criptează lucruri pe care le ținem în baza de date dar nu trebuie să fie citibile din backup
// (tokenul Google). Cheia vine din SESSION_SECRET. Dacă se schimbă secretul, Google trebuie reconectat.
import crypto from 'node:crypto';
import { getSecret } from './auth.js';

const key = async () => crypto.createHash('sha256').update(`box:${await getSecret()}`).digest();

export async function seal(text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', await key(), iv);
  const data = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return ['v1', iv.toString('base64url'), c.getAuthTag().toString('base64url'), data.toString('base64url')].join('.');
}

export async function open(box) {
  try {
    const [v, iv, tag, data] = String(box || '').split('.');
    if (v !== 'v1') return null;
    const d = crypto.createDecipheriv('aes-256-gcm', await key(), Buffer.from(iv, 'base64url'));
    d.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([d.update(Buffer.from(data, 'base64url')), d.final()]).toString('utf8');
  } catch {
    return null;
  }
}
