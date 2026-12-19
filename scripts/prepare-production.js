const fs = require('fs');
const path = require('path');
require('./build-english')();

const root = process.cwd();
const out = path.join(root, 'public');

const raw = process.env.VERCEL_ENV === 'production'
  ? (process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || '')
  : (process.env.VERCEL_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || '');

const host = String(raw).replace(/^https?:\/\//, '').replace(/\/$/, '');
const origin = host ? `https://${host}` : '';
const onVercel = process.env.VERCEL === '1';

if (onVercel && !origin) {
  console.error('Vercel did not provide a site URL, so the WhatsApp preview cannot be set.');
  process.exit(1);
}

const rootFiles = [
  'index.html',
  'about.html',
  'services.html',
  'natural-childbirth.html',
  'laparoscopy.html',
  'locations.html',
  'pregnancy-follow-up.html',
  'ivf-icsi.html',
  'certificates.html',
  'robots.txt',
  'sitemap.xml',
  'google2a240f59b85b8a55.html',
  'og.jpg',
  'favicon.ico'
];

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

function publish(rel) {
  const src = path.join(root, rel);
  const dest = path.join(out, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (origin && /\.(html|txt|xml|js)$/.test(rel)) {
    const text = fs.readFileSync(src, 'utf8').split('__SITE_ORIGIN__').join(origin);
    fs.writeFileSync(dest, text);
    console.log('Set site URL in', rel);
    return;
  }
  fs.copyFileSync(src, dest);
}

function publishDir(rel) {
  for (const entry of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
    const child = path.posix.join(rel, entry.name);
    if (entry.isDirectory()) publishDir(child);
    else publish(child);
  }
}

for (const file of rootFiles) publish(file);
for (const dir of ['css', 'js', 'assets', 'en']) publishDir(dir);

if (origin) console.log('Published public/ for', origin);
else console.log('Published public/ without a live URL. Vercel fills the address during deploy.');
