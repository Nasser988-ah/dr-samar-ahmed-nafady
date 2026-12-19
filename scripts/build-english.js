const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'js', 'main.js'), 'utf8');
const chunk = src.slice(src.indexOf('const translations'), src.indexOf('let lang'));
const { translations, pageMeta, clinics } = new Function(chunk + '\nreturn {translations, pageMeta, clinics};')();

const pages = [
  'index.html',
  'about.html',
  'services.html',
  'natural-childbirth.html',
  'laparoscopy.html',
  'locations.html',
  'pregnancy-follow-up.html',
  'ivf-icsi.html',
  'certificates.html'
];

const footerExtra = `
          <a href="pregnancy-follow-up.html" data-i18n="pregnancy.short">متابعة الحمل</a>
          <a href="ivf-icsi.html" data-i18n="ivf.short">الحقن المجهري</a>`;

function urls(file) {
  if (file === 'index.html') return { ar: '__SITE_ORIGIN__/', en: '__SITE_ORIGIN__/en/' };
  return { ar: `__SITE_ORIGIN__/${file}`, en: `__SITE_ORIGIN__/en/${file}` };
}

function replaceI18n(html, language) {
  return html.replace(/<([a-z0-9]+)(\s[^>]*?data-i18n="([^"]+)"[^>]*)>([\s\S]*?)<\/\1>/gi, (full, tag, attrs, key) => {
    const value = translations[language][key];
    if (!value) return full;
    return `<${tag}${attrs}>${value}</${tag}>`;
  });
}

function rebuildFaq(html, page, language) {
  const prefix = page === 'lap' ? 'lap' : page;
  const questions = [1, 2, 3].map((n) => ({
    q: translations[language][`${prefix}.q${n}`],
    a: translations[language][`${prefix}.a${n}`]
  })).filter((item) => item.q && item.a);
  if (!questions.length || !html.includes('"@type": "FAQPage"')) return html;
  const data = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: language,
    mainEntity: questions.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a }
    }))
  };
  return html.replace(/<script type="application\/ld\+json">[\s\S]*?"@type": "FAQPage"[\s\S]*?<\/script>/, `<script type="application/ld+json">\n  ${JSON.stringify(data, null, 2).replace(/\n/g, '\n  ')}\n  </script>`);
}

function applyMeta(html, page, language, file, english) {
  const meta = pageMeta[language][page];
  const pair = urls(file);
  let out = html;
  if (meta) {
    out = out.replace(/<title>[^<]*<\/title>/, `<title>${meta.title}</title>`);
    out = out.replace(/(<meta name="description" content=")[^"]*(")/, `$1${meta.desc}$2`);
    out = out.replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${meta.title}$2`);
    out = out.replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${meta.desc}$2`);
    out = out.replace(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${meta.title}$2`);
    out = out.replace(/(<meta name="twitter:description" content=")[^"]*(")/, `$1${meta.desc}$2`);
  }
  out = out.replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${english ? pair.en : pair.ar}$2`);
  out = out.replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${english ? pair.en : pair.ar}$2`);
  out = out.replace(/(<link rel="alternate" hreflang="ar" href=")[^"]*(")/, `$1${pair.ar}$2`);
  out = out.replace(/(<link rel="alternate" hreflang="x-default" href=")[^"]*(")/, `$1${pair.ar}$2`);
  if (out.includes('hreflang="en"')) {
    out = out.replace(/(<link rel="alternate" hreflang="en" href=")[^"]*(")/, `$1${pair.en}$2`);
  } else {
    out = out.replace(
      /(<link rel="alternate" hreflang="ar" href="[^"]+">)/,
      `$1\n  <link rel="alternate" hreflang="en" href="${pair.en}">`
    );
  }
  out = out.replace(
    /<meta property="og:locale" content="[^"]+">/,
    `<meta property="og:locale" content="${english ? 'en_US' : 'ar_EG'}">`
  );
  return out;
}

function stripLanguageFlash(html) {
  return html.replace(/\s*try \{ var savedLang = localStorage\.getItem\('samar-language'\); if \(savedLang === 'en'\) \{ document\.documentElement\.lang = 'en'; document\.documentElement\.dir = 'ltr'; \} \} catch \(e\) \{\}/, '');
}

function addFooterLinks(html) {
  if (html.includes('href="pregnancy-follow-up.html"')) return html;
  return html.replace(
    /(<a href="laparoscopy\.html" data-i18n="groups\.lap">[^<]*<\/a>)/,
    `$1${footerExtra}`
  );
}

function makeServicePage(page, file, relatedHref, relatedKey) {
  let html = fs.readFileSync(path.join(root, 'natural-childbirth.html'), 'utf8');
  html = html.replace('data-page="natural"', `data-page="${page}"`);
  html = html.replace(/data-i18n="natural\.(pageEyebrow|pageTitle|pageIntro|whyEyebrow|whyTitle|body1|body2|p1|p2|p3|faqTitle|coverTitle|c1|c2|c3|c4|q1|a1|q2|a2|q3|a3)"/g, (full, name) => `data-i18n="${page}.${name}"`);
  html = html.replace(
    /<a class="text-link" href="laparoscopy\.html"><span data-i18n="groups\.lap">[^<]*<\/span> <span aria-hidden="true">↗<\/span><\/a>/,
    `<a class="text-link" href="${relatedHref}"><span data-i18n="${relatedKey}">${translations.ar[relatedKey] || ''}</span> <span aria-hidden="true">↗</span></a>`
  );
  html = replaceI18n(html, 'ar');
  html = rebuildFaq(html, page, 'ar');
  html = applyMeta(html, page, 'ar', file, false);
  return html;
}

function translateClinics(html) {
  const pairs = [];
  clinics.forEach((clinic) => {
    ['area', 'name', 'address', 'days', 'hours', 'fee', 'special'].forEach((field) => {
      if (clinic[field] && clinic[field].ar && clinic[field].en) pairs.push([clinic[field].ar, clinic[field].en]);
    });
  });
  pairs.push(['700 جنيه', '700 EGP'], ['850 جنيه', '850 EGP'], ['500 جنيه', '500 EGP']);
  pairs.sort((a, b) => b[0].length - a[0].length);
  let out = html;
  pairs.forEach(([ar, en]) => {
    out = out.split(ar).join(en);
  });
  return out;
}

function toEnglish(html, file) {
  const page = (html.match(/data-page="([^"]+)"/) || [])[1];
  let out = html.replace('<html lang="ar" dir="rtl">', '<html lang="en" dir="ltr">');
  out = replaceI18n(out, 'en');
  out = translateClinics(out);
  out = rebuildFaq(out, page, 'en');
  out = applyMeta(out, page, 'en', file, true);
  out = out.replace(
    /document\.documentElement\.classList\.add\('js'\);/,
    "document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr';\n    document.documentElement.classList.add('js');"
  );
  out = out.replace(/(href|src|srcset|data-full)="((?:css|js|assets|favicon\.ico)[^"]*)"/g, '$1="../$2"');
  out = out.replace(/data-lang-toggle>EN/g, 'data-lang-toggle>عربي');
  return out;
}

function build() {
  fs.writeFileSync(path.join(root, 'pregnancy-follow-up.html'), makeServicePage('pregnancy', 'pregnancy-follow-up.html', 'natural-childbirth.html', 'natural.short'));
  fs.writeFileSync(path.join(root, 'ivf-icsi.html'), makeServicePage('ivf', 'ivf-icsi.html', 'pregnancy-follow-up.html', 'pregnancy.short'));

  const enDir = path.join(root, 'en');
  fs.mkdirSync(enDir, { recursive: true });

  pages.forEach((file) => {
    let html = fs.readFileSync(path.join(root, file), 'utf8');
    html = stripLanguageFlash(html);
    html = addFooterLinks(html);
    html = applyMeta(html, (html.match(/data-page="([^"]+)"/) || [])[1], 'ar', file, false);
    fs.writeFileSync(path.join(root, file), html);
    fs.writeFileSync(path.join(enDir, file), toEnglish(html, file));
  });
  console.log('Built English pages in en/ and refreshed hreflang.');
}

if (require.main === module) build();
module.exports = build;
