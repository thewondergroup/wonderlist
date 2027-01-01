#!/usr/bin/env node
/* Builds The Wonder List from the files in source/content/.
   The finished site is written to the top level of the repository, which is where GitHub Pages serves it from,
   and to docs/ as a spare copy for a Pages setup that points at that folder.
   source/preview/ is a single-page, hash-routed copy for sharing as a preview.
   Each copy includes api/*.json, the feed the app can read. */
const fs = require('fs');
const path = require('path');
const WL = require('./src/site.js');

const root = __dirname;
const read = (f) => JSON.parse(fs.readFileSync(path.join(root, 'content', f), 'utf8'));
const data = { site: read('site.json'), places: read('places.json'), guides: read('guides.json'), areas: read('areas.json'), news: read('news.json') };
// Instagram posts are optional. They are pulled in by source/instagram.js.
const igFile = path.join(root, 'content', 'instagram.json');
data.instagram = fs.existsSync(igFile) ? JSON.parse(fs.readFileSync(igFile, 'utf8')) : { sample: false, posts: [] };
// Reel clips are fetched fresh by the hourly job and are not kept in the repository, so a build made
// anywhere else has none. A reel without its clip simply shows its cover picture.
(data.instagram.posts || []).forEach((po) => {
  if (po.video && !fs.existsSync(path.join(root, 'assets/video', po.video))) delete po.video;
});
// Every list ever pulled in, each with a page of its own (see source/instagram.js).
const listsFile = path.join(root, 'content', 'lists.json');
data.lists = fs.existsSync(listsFile) ? JSON.parse(fs.readFileSync(listsFile, 'utf8')).lists : [];
const sampleIg = JSON.parse(fs.readFileSync(path.join(root, 'content', 'instagram.sample.json'), 'utf8'));
// The preview keeps to the sample lists, pages included.
const previewData = Object.assign({}, data, { instagram: sampleIg,
  lists: (sampleIg.posts || []).filter((po) => (po.slides || []).length > 1).map((po) => Object.assign({ slug: WL.slugify(String(po.caption || '').split(/\n+/)[0]) }, po)) });
const SITE = data.site.url;

// Fail the build on broken references, so the site and the app never get bad data.
const slugs = new Set(data.places.map((p) => p.slug));
const images = new Set(fs.readdirSync(path.join(root, 'assets/img')));
const areaNames = new Set(data.areas.map((a) => a.name));
const problems = [];
data.places.forEach((p) => {
  [p.image].concat(p.gallery || []).forEach((i) => { if (!images.has(i)) problems.push(`${p.slug}: missing image ${i}`); });
  if (!areaNames.has(p.area)) problems.push(`${p.slug}: area "${p.area}" is not in areas.json`);
  p.occasions.forEach((o) => { if (!data.site.occasions.includes(o)) problems.push(`${p.slug}: unknown occasion ${o}`); });
  (p.features || []).forEach((f) => { if (!(data.site.features || []).some((x) => x.id === f)) problems.push(`${p.slug}: unknown feature ${f}`); });
});
data.guides.forEach((g) => {
  if (!images.has(g.image)) problems.push(`${g.slug}: missing image ${g.image}`);
  g.places.forEach((s) => { if (!slugs.has(s)) problems.push(`${g.slug}: unknown place ${s}`); });
});
data.news.forEach((n) => { if (n.route === 'place' && !slugs.has(n.slug)) problems.push(`news: unknown place ${n.slug}`); if (n.route === 'guide' && !data.guides.some((g) => g.slug === n.slug)) problems.push(`news: unknown guide ${n.slug}`); });
const F = data.site.founding;
[F.image].concat(F.shots.main.map((t) => t.image), F.shots.left, F.shots.right, F.strip, data.instagram.posts.map((t) => t.image), ...data.instagram.posts.map((t) => t.slides || [])).forEach((i) => { if (!images.has(i)) problems.push(`sign-up page: missing image ${i}`); });
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---- fonts: shipped with the site, so they never depend on another server ---- */
const FONTS = [
  ['Playfair Display', 400, 'normal', 'playfair-display-latin-400-normal.woff2'],
  ['Playfair Display', 400, 'italic', 'playfair-display-latin-400-italic.woff2'],
  ['Playfair Display', 500, 'normal', 'playfair-display-latin-500-normal.woff2'],
  ['Playfair Display', 500, 'italic', 'playfair-display-latin-500-italic.woff2'],
  ['Julius Sans One', 400, 'normal', 'julius-sans-one-latin-400-normal.woff2'],
  ['Inter', 400, 'normal', 'inter-latin-400-normal.woff2'],
  ['Inter', 500, 'normal', 'inter-latin-500-normal.woff2'],
  ['Inter', 600, 'normal', 'inter-latin-600-normal.woff2'],
  // The sign-up page: Cormorant Garamond, the lettering on the Instagram list covers, with Jost beside it.
  ['Cormorant Garamond', 400, 'normal', 'cormorant-garamond-latin-400-normal.woff2'],
  ['Cormorant Garamond', 400, 'italic', 'cormorant-garamond-latin-400-italic.woff2'],
  ['Cormorant Garamond', 500, 'normal', 'cormorant-garamond-latin-500-normal.woff2'],
  ['Cormorant Garamond', 500, 'italic', 'cormorant-garamond-latin-500-italic.woff2'],
  ['Jost', 400, 'normal', 'jost-latin-400-normal.woff2'],
  ['Jost', 500, 'normal', 'jost-latin-500-normal.woff2'],
  // The grid page: Jost again, mostly in its light weight.
  ['Jost', 300, 'normal', 'jost-latin-300-normal.woff2']
];
function fontCss(inline) {
  return FONTS.map(([family, weight, style, file]) => {
    const src = inline
      ? 'data:font/woff2;base64,' + fs.readFileSync(path.join(root, 'assets/fonts', file)).toString('base64')
      : '../fonts/' + file;
    return `@font-face{font-family:"${family}";font-style:${style};font-weight:${weight};font-display:swap;src:url(${src}) format("woff2")}`;
  }).join('\n') + '\n';
}

/* ---- structured data ---- */
const pageUrl = (file) => SITE + '/' + (file === 'index.html' ? '' : file.replace(/\.html$/, ''));
const staticCtx = WL.makeCtx('static', '', data.site);
const abs = (href) => pageUrl(href);
const ORG = { '@type': 'Organization', name: data.site.name, url: SITE + '/', sameAs: ['https://www.instagram.com/' + data.site.instagram + '/'] };

function structured(out, route, url) {
  const ld = [], m = out.meta, it = out.item;
  if (route.name === 'home' || route.name === 'join' || route.name === 'grid') {
    ld.push(Object.assign({ '@context': 'https://schema.org', description: route.name === 'grid' ? out.description : data.site.description, logo: SITE + '/mail/logo.png', parentOrganization: { '@type': 'Organization', name: data.site.parent } }, ORG));
    ld.push({ '@context': 'https://schema.org', '@type': 'WebSite', name: data.site.name, url: SITE + '/' });
  }
  if (route.name === 'place') {
    const type = { restaurant: 'Restaurant', bar: 'BarOrPub', hotel: 'Hotel' }[it.category] || 'LocalBusiness';
    const biz = { '@context': 'https://schema.org', '@type': type, name: it.name, description: it.verdict, url,
      image: SITE + '/img/' + it.image, priceRange: it.price,
      address: { '@type': 'PostalAddress', addressLocality: it.city, addressRegion: it.area, addressCountry: 'GB' },
      review: { '@type': 'Review', reviewBody: it.verdict, author: ORG, dateModified: it.updated } };
    if (it.cuisine) biz.servesCuisine = it.cuisine;
    if (it.phone) biz.telephone = it.phone;
    ld.push(biz);
  }
  if (route.name === 'guide') {
    ld.push({ '@context': 'https://schema.org', '@type': 'Article', headline: it.title, description: it.standfirst, url,
      image: SITE + '/img/' + it.image, datePublished: it.published, dateModified: it.updated, author: ORG, publisher: ORG });
  }
  if (m.list && m.list.length) {
    ld.push({ '@context': 'https://schema.org', '@type': 'ItemList', name: out.title.split(' | ')[0], numberOfItems: m.list.length,
      itemListElement: m.list.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name, url: abs(staticCtx.link('place', p.slug)) })) });
  }
  // A list page is an article; the front page and the page of all lists name the lists in order.
  if (m.article) {
    const a = m.article, when = String(a.timestamp).replace(/\+0000$/, 'Z');
    ld.push({ '@context': 'https://schema.org', '@type': 'Article', headline: it.name, description: out.description, url, mainEntityOfPage: url,
      image: a.slides.map((f) => SITE + '/img/' + f), datePublished: when, dateModified: when, author: ORG, publisher: Object.assign({ logo: { '@type': 'ImageObject', url: SITE + '/mail/logo.png' } }, ORG) });
    ld.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: data.site.name, item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: data.site.grid.listsTitle, item: pageUrl('lists.html') },
      { '@type': 'ListItem', position: 3, name: it.name }] });
  }
  if (m.lists && m.lists.length) {
    ld.push({ '@context': 'https://schema.org', '@type': 'ItemList', name: data.site.grid.listsTitle, numberOfItems: m.lists.length,
      itemListElement: m.lists.map((l, i) => ({ '@type': 'ListItem', position: i + 1, name: WL.listParts(l.caption).title, url: pageUrl('lists/' + l.slug + '.html') })) });
  }
  if (m.crumbs && m.crumbs.length) {
    ld.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: m.crumbs.map((c, i) => Object.assign({ '@type': 'ListItem', position: i + 1, name: c.name }, c.href && i < m.crumbs.length - 1 ? { item: SITE + '/' + c.href.replace(/^(\.\.\/)+/, '').replace(/\.html$/, '') } : {})) });
  }
  if (m.faq && m.faq.length) {
    ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: m.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  }
  return ld.map((o) => '<script type="application/ld+json">' + JSON.stringify(o).replace(/</g, '\\u003c') + '</script>').join('\n');
}

// A short stamp of the current styles, scripts and content. It goes on the end of their addresses,
// so a browser that has an older copy saved fetches the new one as soon as the site changes.
let stamp = '';
function version() {
  if (!stamp) {
    const h = require('crypto').createHash('sha1');
    ['src/site.css', 'src/site.js'].forEach((f) => h.update(fs.readFileSync(path.join(root, f))));
    h.update(JSON.stringify(data));
    stamp = '?v=' + h.digest('hex').slice(0, 8);
  }
  return stamp;
}

// The tab icon: the W mark on black. The files are made once by source/assets/icons/make.py and copied as they are.
const ICONS = ['favicon.ico', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'];
const icons = (base) => `<link rel="icon" href="${base}favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="192x192" href="${base}icon-192.png">
<link rel="apple-touch-icon" href="${base}apple-touch-icon.png">
<link rel="manifest" href="${base}site.webmanifest">`;

function doc({ title, description, body, base, url, image, extraHead, script, type, search, v = '', icon = true }) {
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${search ? `<meta name="claude:search" content="${esc(search)}">\n` : ''}<meta name="description" content="${esc(description)}">
${url ? `<link rel="canonical" href="${url}">\n<meta property="og:url" content="${url}">` : ''}
<meta property="og:site_name" content="${esc(data.site.name)}">
<meta property="og:type" content="${type || 'website'}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
${image ? `<meta property="og:image" content="${image}">\n<meta name="twitter:card" content="summary_large_image">` : ''}
${url && GUIDE_OUT ? `<link rel="alternate" type="application/rss+xml" title="${esc(data.site.name)} guides" href="${SITE}/feed.xml">` : ''}
${icon ? icons(base) + '\n' : ''}<link rel="stylesheet" href="${base}css/fonts.css">
<link rel="stylesheet" href="${base}css/site.css${v}">
${extraHead || ''}
</head>
<body>
${body}
<script src="${base}js/content.js${v}"></script>
<script src="${base}js/site.js${v}"></script>
<script>${script}</script>
</body>
</html>
`;
}

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}
// Only ever remove what the build itself writes, so the repository's own files are safe.
const GENERATED = ['img', 'css', 'js', 'fonts', 'api', 'video', 'mail', 'places', 'guides', 'london', 'lists', 'sitemap.xml', 'robots.txt', 'llms.txt', 'feed.xml', '.nojekyll', 'site.webmanifest'].concat(ICONS);
function clean(out) {
  if (!fs.existsSync(out)) return;
  GENERATED.forEach((n) => fs.rmSync(path.join(out, n), { recursive: true, force: true }));
  fs.readdirSync(out).filter((f) => f.endsWith('.html')).forEach((f) => fs.rmSync(path.join(out, f)));
}
function copyShared(out, inlineFonts) {
  clean(out);
  fs.mkdirSync(path.join(out, 'img'), { recursive: true });
  images.forEach((i) => fs.copyFileSync(path.join(root, 'assets/img', i), path.join(out, 'img', i)));
  // Reel videos, when there are any, live in assets/video and are copied as they are.
  const vids = path.join(root, 'assets/video');
  if (fs.existsSync(vids)) { fs.mkdirSync(path.join(out, 'video'), { recursive: true }); fs.readdirSync(vids).forEach((v) => fs.copyFileSync(path.join(vids, v), path.join(out, 'video', v))); }
  // Pictures for the welcome email (source/signup/google-sheet.gs). The email always asks for the same
  // three addresses, mail/list-1.jpg to list-3.jpg, so it shows whatever the newest lists are when it is opened.
  if (!inlineFonts) {
    const mail = path.join(root, 'assets/mail');
    fs.mkdirSync(path.join(out, 'mail'), { recursive: true });
    if (fs.existsSync(mail)) fs.readdirSync(mail).forEach((f) => fs.copyFileSync(path.join(mail, f), path.join(out, 'mail', f)));
    if (!data.instagram.sample) {
      const posts = data.instagram.posts || [];
      const lists = posts.filter((po) => po.type === 'CAROUSEL_ALBUM');
      lists.concat(posts.filter((po) => lists.indexOf(po) === -1)).slice(0, 3).forEach((po, i) => {
        if (po.image && images.has(po.image)) fs.copyFileSync(path.join(root, 'assets/img', po.image), path.join(out, 'mail', 'list-' + (i + 1) + '.jpg'));
      });
    }
  }
  if (!inlineFonts) {
    ICONS.forEach((f) => fs.copyFileSync(path.join(root, 'assets/icons', f), path.join(out, f)));
    write(path.join(out, 'site.webmanifest'), JSON.stringify({
      name: data.site.name, short_name: data.site.name, start_url: './', display: 'browser',
      background_color: '#000000', theme_color: '#000000',
      icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }]
    }, null, 1) + '\n');
  }
  write(path.join(out, 'css/site.css'), fs.readFileSync(path.join(root, 'src/site.css'), 'utf8'));
  write(path.join(out, 'css/fonts.css'), fontCss(inlineFonts));
  if (!inlineFonts) {
    fs.mkdirSync(path.join(out, 'fonts'), { recursive: true });
    FONTS.forEach((f) => fs.copyFileSync(path.join(root, 'assets/fonts', f[3]), path.join(out, 'fonts', f[3])));
  }
  write(path.join(out, 'js/site.js'), fs.readFileSync(path.join(root, 'src/site.js'), 'utf8'));
  // Sample Instagram posts are for the preview only. They never go out with the live site.
  // The preview keeps to the sample lists, so it never carries copies of the real Instagram pictures.
  // The one real thing the preview borrows is the follower count, so the line that quotes it can be seen there.
  if (inlineFonts && data.instagram.followers && previewData.instagram) previewData.instagram.followers = data.instagram.followers;
  const shown = inlineFonts ? previewData
    : data.instagram.sample && !data.site.showSamples ? Object.assign({}, data, { instagram: { sample: true, posts: [] } }) : data;
  // While holding, the pages that go out need only the site's wording and the Instagram posts, so the guide's
  // places, guides, areas and news stay behind.
  const sent = inlineFonts || GUIDE_OUT ? shown : Object.assign({}, shown, { places: [], guides: [], areas: [], news: [] });
  write(path.join(out, 'js/content.js'), 'window.WL_CONTENT = ' + JSON.stringify(sent).replace(/</g, '\\u003c') + ';\n');
  // The feed for the app: same content the pages are built from.
  if (inlineFonts || GUIDE_OUT) write(path.join(out, 'api/places.json'), JSON.stringify(data.places, null, 2));
  if (inlineFonts || GUIDE_OUT) write(path.join(out, 'api/guides.json'), JSON.stringify(data.guides, null, 2));
  if (inlineFonts || GUIDE_OUT) write(path.join(out, 'api/areas.json'), JSON.stringify(data.areas, null, 2));
  if (inlineFonts || GUIDE_OUT) write(path.join(out, 'api/news.json'), JSON.stringify(data.news, null, 2));
  if (inlineFonts || GUIDE_OUT) write(path.join(out, 'api/site.json'), JSON.stringify(data.site, null, 2));
}

/* ---- static site ---- */
const today = new Date().toISOString().slice(0, 10);
// While "holding" is on, a sign-up page is the front door: the grid page when site.json says "front": "grid",
// otherwise the first sign-up page. Nothing of the guide goes out at all (its pages, its data, its feed), since
// it is still sample content and holds things that stay under wraps until launch. Set "showGuide": true to put
// the guide's pages back beside it for testing, as they were (homepage at home.html).
const HOLDING = !!data.site.holding;
const FRONT = !HOLDING ? 'home' : (data.site.front === 'grid' && data.site.grid ? 'grid' : 'join');
const GUIDE_OUT = !HOLDING || !!data.site.showGuide;
const pages = [
  { file: 'index.html', route: { name: FRONT } },
  HOLDING && GUIDE_OUT ? { file: 'home.html', route: { name: 'home' } } : null,
  { file: 'join.html', route: { name: 'join' }, canonical: FRONT === 'join' ? 'index.html' : null },
  // The first Wonder List site's grid, rebuilt.
  // When the grid is the front page it has one address, the top of the site. grid.html only sends old links there.
  data.site.grid ? { file: 'grid.html', route: { name: 'grid' }, canonical: FRONT === 'grid' ? 'index.html' : null, moved: FRONT === 'grid' ? './' : null } : null,
  { file: '404.html', route: { name: 'missing' } }
].filter(Boolean)
  // The lists: one page each, and a page of them all.
  .concat(data.site.grid && data.lists.length ? [{ file: 'lists.html', route: { name: 'lists' } }]
    .concat(data.lists.map((l) => ({ file: `lists/${l.slug}.html`, route: { name: 'list', slug: l.slug }, lastmod: String(l.timestamp).slice(0, 10) }))) : [])
  .concat(!GUIDE_OUT ? [] : [
  { file: 'places.html', route: { name: 'places' } },
  { file: 'guides.html', route: { name: 'guides' } },
  { file: 'roulette.html', route: { name: 'roulette' } },
  { file: 'gold.html', route: { name: 'gold' } },
  { file: 'links.html', route: { name: 'links' } },
  { file: 'my-list.html', route: { name: 'my-list' } }
]
  .concat(data.places.map((p) => ({ file: `places/${p.slug}.html`, route: { name: 'place', slug: p.slug }, lastmod: p.updated })))
  .concat(data.guides.map((g) => ({ file: `guides/${g.slug}.html`, route: { name: 'guide', slug: g.slug }, lastmod: g.updated })))
  .concat(data.site.categories.map((c) => ({ file: `london/${c.slug}.html`, route: { name: 'category', slug: c.slug } })))
  .concat(WL.liveAreas(data).map((a) => ({ file: `london/${a.slug}.html`, route: { name: 'area', slug: a.slug } })))
  .concat(WL.liveOccasions(data).map((o) => ({ file: `london/${WL.slugify(o)}.html`, route: { name: 'occasion', slug: WL.slugify(o) } })))
  .concat(WL.liveFeatures(data).map((f) => ({ file: `london/${f.slug}.html`, route: { name: 'feature', slug: f.slug } }))));

const INDEXABLE = data.site.indexable !== false;
// While holding, search engines read the front page only (and the same page at its other address).
const searchable = (pg) => pg.route.name !== 'missing' && (HOLDING ? (pg.file === 'index.html' || pg.canonical === 'index.html' || pg.route.name === 'list' || pg.route.name === 'lists' || (GUIDE_OUT && INDEXABLE)) : (INDEXABLE || ['join', 'grid', 'list', 'lists'].includes(pg.route.name)));
// The link home is worked out in the page, because the site lives in a folder on the test address and at the top of its own domain.
const notFound = () => `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Page not found | ${esc(data.site.name)}</title><meta name="robots" content="noindex"><link rel="icon" id="ico" href="/favicon.ico">
<style>html,body{height:100%;margin:0}body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px;box-sizing:border-box;background:#111;color:#fff;font:300 18px/1.5 "Helvetica Neue",Arial,sans-serif;letter-spacing:.04em;text-align:center}h1{margin:0;font-size:15px;font-weight:400;letter-spacing:.32em;text-transform:uppercase}p{margin:0;color:rgba(255,255,255,.8)}a{display:inline-block;padding:14px 26px;background:#ac967e;color:#111;font-size:14px;font-weight:500;letter-spacing:.12em;text-transform:uppercase;text-decoration:none}a:focus-visible{outline:2px solid #fff;outline-offset:3px}</style></head>
<body><h1>${esc(data.site.name)}</h1><p>That page is not here.</p><a id="home" href="/">Go to the front page</a>
<script>(function(){var p=location.pathname.split('/');var h=/\.github\.io$/.test(location.hostname)&&p[1]?'/'+p[1]+'/':'/';document.getElementById('home').href=h;document.getElementById('ico').href=h+'favicon.ico';})();</script>
</body></html>
`;
// A page that has moved: it sends the visitor on at once, keeping anything after ? or # in the address, and tells
// search engines where the real page is. (The site has no server of its own to do this.)
const movedTo = (to, url) => `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><title>${esc(data.site.name)}</title>
<link rel="canonical" href="${url}">
<script>location.replace(${JSON.stringify(to)} + location.search + location.hash);</script>
<meta http-equiv="refresh" content="0; url=${to}">
</head><body><p><a href="${to}">${esc(data.site.name)}</a></p></body></html>
`;
function buildStatic(dist) {
copyShared(dist, false);
const seen = new Set();
pages.forEach((pg) => {
  if (seen.has(pg.file)) { console.error('Two pages want the same address: ' + pg.file); process.exit(1); }
  seen.add(pg.file);
  const base = pg.file.includes('/') ? '../' : '';
  const out = WL.render(WL.makeCtx('static', base, data.site), data, pg.route);
  const url = pageUrl(pg.canonical || pg.file);
  if (pg.moved) { write(path.join(dist, pg.file), movedTo(pg.moved, url)); return; }
  // The sign-up page is real, so search engines may read it even while the guide is still sample content.
  // While sample lists are on show, it is kept out of search too.
  const samplesOnShow = data.instagram.sample && data.site.showSamples;
  const hide = !searchable(pg) || (samplesOnShow && (pg.route.name === 'join' || pg.route.name === 'grid'));
  // While holding, the not-found page stands alone: no menus leading to pages that are not there.
  if (HOLDING && !GUIDE_OUT && pg.route.name === 'missing') { write(path.join(dist, pg.file), notFound()); return; }
  const img = out.item && out.item.image ? out.item.image : 'dining-room.jpg';
  write(path.join(dist, pg.file), doc({
    title: out.title, description: out.description, body: out.html, base, url,
    image: SITE + '/img/' + img, v: version(),
      extraHead: (hide ? '<meta name="robots" content="noindex">\n' : '') + structured(out, pg.route, url),
    type: pg.route.name === 'guide' ? 'article' : 'website',
    script: `WL.mount(document, WL_CONTENT, WL.makeCtx('static', '${base}', WL_CONTENT.site));`
  }));
});

const listed = pages.filter((p) => !['404.html', 'links.html', 'my-list.html'].includes(p.file) && !p.canonical && searchable(p));
write(path.join(dist, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  listed.map((p) => `  <url><loc>${pageUrl(p.file)}</loc><lastmod>${p.lastmod || today}</lastmod></url>`).join('\n') + '\n</urlset>\n');

// Search engines and AI search crawlers are all welcome. Listing the AI ones by name makes the choice explicit.
write(path.join(dist, '.nojekyll'), '');
write(path.join(dist, 'robots.txt'), !INDEXABLE && !HOLDING ? 'User-agent: *\nAllow: /\n\nSitemap: ' + SITE + '/sitemap.xml\n' : ['User-agent: *', 'Allow: /', '',
  ...['OAI-SearchBot', 'ChatGPT-User', 'GPTBot', 'Claude-SearchBot', 'Claude-User', 'ClaudeBot', 'PerplexityBot', 'Perplexity-User', 'Google-Extended']
    .flatMap((b) => ['User-agent: ' + b, 'Allow: /', '']),
  'Sitemap: ' + SITE + '/sitemap.xml', ''].join('\n'));

// A short plain-text account of the site for AI assistants that look for one (llms.txt).
if (data.site.grid) {
  const g = data.site.grid, f = data.site.founding;
  write(path.join(dist, 'llms.txt'), ['# ' + data.site.name, '', '> ' + (g.description || f.summary), '',
    g.about, '', '## What members get', ''].concat((f.gets || []).flatMap((c) => c.items).map((i) => '- ' + i),
    ['', 'Joining is free: ' + SITE + '/', '', '## The lists', ''],
    data.lists.map((l) => { const t = WL.listParts(l.caption); return '- [' + t.title + '](' + pageUrl('lists/' + l.slug + '.html') + ')' + (t.intro ? ': ' + t.intro : ''); }),
    ['', '## Questions', ''], (g.faq || []).flatMap((q) => ['### ' + q.q, q.a, '']),
    ['## Contact', '', '- Instagram: https://www.instagram.com/' + data.site.instagram + '/', '- Email: ' + data.site.email, '']).join('\n'));
}

const rfc822 = (iso) => new Date(iso + 'T09:00:00Z').toUTCString();
if (GUIDE_OUT) write(path.join(dist, 'feed.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>${esc(data.site.name)}</title>
<link>${SITE}/</link>
<description>${esc(data.site.description)}</description>
<language>en-gb</language>
${data.guides.map((g) => `<item><title>${esc(g.title)}</title><link>${pageUrl('guides/' + g.slug + '.html')}</link><guid>${pageUrl('guides/' + g.slug + '.html')}</guid><pubDate>${rfc822(g.published)}</pubDate><description>${esc(g.standfirst)}</description></item>`).join('\n')}
</channel></rss>
`);

}
const repo = path.join(root, '..');
buildStatic(repo);
buildStatic(path.join(repo, 'docs'));

/* ---- preview (one page, hash routes, fonts inlined) ---- */
const prev = path.join(root, 'preview');
copyShared(prev, true);
const home = WL.render(WL.makeCtx('app', '', data.site), previewData, { name: FRONT });
write(path.join(prev, 'index.html'), doc({
  title: 'The Wonder List', description: data.site.description, base: '', icon: false,
  search: 'Preview of The Wonder List website. It opens on a sign-up page for founding members and news, with a gold membership card that takes your name, and also holds a sample guide to restaurants, bars and hotels in London with guides, a roulette that plans an evening and a saved list. Dark, editorial, black and gold.',
  body: '<div id="app">' + home.html + '</div>', script: 'WL.start(WL_CONTENT);'
}));

console.log(`Built ${pages.length} static pages and the preview from ${data.places.length} places, ${data.guides.length} guides and ${data.areas.length} areas.`);
