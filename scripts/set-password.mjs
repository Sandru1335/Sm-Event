// Setează parola echipei sau a boss-ului direct pe server (alternativa la /boss → Setări).
// Folosire:  npm run set-password -- echipa
//            npm run set-password -- boss
// Rulează din folderul web, pe calculatorul / serverul unde e baza de date
// (cu aceeași variabilă DATABASE_URL ca site-ul, dacă folosești PostgreSQL).

import readline from 'node:readline';
import { getDb } from '../lib/db.js';
import { setSetting, logActivity } from '../lib/store.js';
import { ZONES, MIN_PASSWORD, hashPassword } from '../lib/password.js';

const arg = (process.argv[2] || '').trim().toLowerCase();
const zone = { echipa: 'team', team: 'team', boss: 'boss' }[arg];
if (!zone) {
  console.log('Spune pentru cine e parola: npm run set-password -- echipa  sau  npm run set-password -- boss');
  process.exit(1);
}

// Citește parola fără să o afișeze pe ecran (o singură sesiune pentru ambele întrebări).
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
const lines = rl[Symbol.asyncIterator]();
let muted = false;
const write = rl._writeToOutput?.bind(rl);
if (write) rl._writeToOutput = (s) => (muted && !/[\r\n]/.test(s) ? undefined : write(s));
async function ask(question) {
  process.stdout.write(question);
  muted = true;
  const { value, done } = await lines.next();
  muted = false;
  if (!process.stdin.isTTY) process.stdout.write('\n');
  return done ? '' : value;
}

const password = await ask(`Parola nouă pentru ${ZONES[zone].label} (minim ${MIN_PASSWORD} caractere): `);
if (password.length < MIN_PASSWORD) {
  console.log('Parola e prea scurtă. Nimic nu s-a schimbat.');
  process.exit(1);
}
const again = await ask('Încă o dată: ');
rl.close();
if (again !== password) {
  console.log('Parolele nu sunt la fel. Nimic nu s-a schimbat.');
  process.exit(1);
}

await getDb();
await setSetting(ZONES[zone].setting, hashPassword(password));
await logActivity({ zone: 'boss', actor: 'server', action: `a schimbat parola ${ZONES[zone].label}` });
console.log(`Parola pentru ${ZONES[zone].label} e schimbată. Cine era intrat cu cea veche trebuie să intre din nou.`);
process.exit(0);
