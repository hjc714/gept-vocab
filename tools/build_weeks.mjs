// Encrypts the weekly class lists (private/weeks/*.json) into
// public/data/weeks.enc.json, so the public site only carries unreadable data.
//   node tools/build_weeks.mjs            build with the parent's passphrase
//   WEEKS_PASS=... node tools/build_weeks.mjs   build with a test passphrase
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { webcrypto as crypto } from 'node:crypto';

const DIR = new URL('../private/weeks/', import.meta.url);
const OUT = new URL('../public/data/weeks.enc.json', import.meta.url);
const PASS = new URL('passphrase.txt', DIR);
const ITER = 600000;

const normalize = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const b64 = b => Buffer.from(b).toString('base64');

function newPass() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = '';
  while (s.length < 16) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < 248 && s.length < 16) s += abc[b % 31];
  return s.match(/.{4}/g).join('-');
}

// same rules as ipa_to_kk in check_words.py
const kk = ipa => ipa
  .replace(/i(?![ːə])(?=$|\s)/g, 'ɪ').replaceAll('eɪ', 'Ⓔ').replaceAll('oʊ', 'Ⓞ')
  .replaceAll('e', 'ɛ').replaceAll('Ⓔ', 'e').replaceAll('Ⓞ', 'o')
  .replace(/[ː.]/g, '').replaceAll('ɡ', 'g').replaceAll('ˈ', 'ˋ').replaceAll('ˌ', 'ˏ');

async function deriveKey(pass, salt, use) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(normalize(pass)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, raw, { name: 'AES-GCM', length: 256 }, false, [use]);
}

const files = readdirSync(DIR).filter(f => f.endsWith('.json')).sort();
const ids = new Set();
const problems = [];
const weeks = files.map(f => {
  const w = JSON.parse(readFileSync(new URL(f, DIR), 'utf8'));
  if (ids.has(w.id)) problems.push(`${f}: 重複 id ${w.id}`);
  ids.add(w.id);
  const d = new Date(w.test + 'T00:00:00Z');
  if (w.test !== '' && (Number.isNaN(+d) || d.toISOString().slice(0, 10) !== w.test)) problems.push(`${f}: 日期 ${w.test}`);
  const seen = new Set();
  for (const it of w.items) {
    if (seen.has(it.en)) problems.push(`${f}: 重複 ${it.en}`);
    seen.add(it.en);
    if (!it.zh || !it.e || it.s?.length !== 2) problems.push(`${f}: 缺內容 ${it.en}`);
    if (!it.say && /[^A-Za-z' -]/.test(it.en)) problems.push(`${f}: 需要 say ${it.en}`);
    if (!it.ipa && !it.en.includes(' ')) problems.push(`${f}: 缺音標 ${it.en}`);
    const parts = it.ipa ? it.ipa.replace(/([^\s.])(?=[ˈˌ])/g, '$1.').split('.').length : 1;
    if (parts > 1 && !it.sy) problems.push(`${f}: 缺音節 ${it.en}`);
    if (it.sy && it.sy.replaceAll('·', '') !== it.en) problems.push(`${f}: 音節拼字不符 ${it.en} ${it.sy}`);
    if (it.sy && it.sy.split('·').length !== parts) console.log(`  註：${it.en} 拼字 ${it.sy}，音標 ${it.ipa}`);
    if (it.ipa) it.kk = kk(it.ipa);
  }
  console.log(`${f}  ${w.title}${w.note ? '・' + w.note : ''}  ${w.test || '日期未定'}  ${w.items.length} 個`);
  return w;
});
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

let pass = process.env.WEEKS_PASS;
if (!pass) {
  if (!existsSync(PASS)) { writeFileSync(PASS, newPass() + '\n'); console.log('已產生新密碼：private/weeks/passphrase.txt'); }
  pass = readFileSync(PASS, 'utf8');
}
const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const plain = new TextEncoder().encode(JSON.stringify(weeks));
const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deriveKey(pass, salt, 'encrypt'), plain);
writeFileSync(OUT, JSON.stringify({ v: 1, iter: ITER, salt: b64(salt), iv: b64(iv), data: b64(data) }) + '\n');

// read the file back and make sure it opens
const o = JSON.parse(readFileSync(OUT, 'utf8'));
const un = s => new Uint8Array(Buffer.from(s, 'base64'));
const back = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un(o.iv) }, await deriveKey(pass, un(o.salt), 'decrypt'), un(o.data));
if (Buffer.compare(Buffer.from(back), Buffer.from(plain))) throw new Error('解密後內容不同');
console.log(`已加密並驗證：${weeks.length} 回`);
