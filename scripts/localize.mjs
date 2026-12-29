// Generate all language versions from the same rendered Astro pages and assets.
import { localizeJournal } from './journal.mjs';
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { parse, serialize, parseFragment } from 'parse5';
const read = (p) => readFileSync(p, 'utf8');
const write = (p, s) => {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, s);
};
const locales = {
  ko: 'ko_KR',
  en: 'en_US',
  ja: 'ja_JP',
  zh: 'zh_CN',
  fr: 'fr_FR',
  es: 'es_ES',
  de: 'de_DE',
  ar: 'ar_SA',
  pt: 'pt_BR',
  id: 'id_ID',
};
const keys = JSON.parse(read('locales/ko.json'));
const files = readdirSync('dist', { recursive: true }).filter((f) => f === 'index.html' || f.endsWith('/index.html'));
const documents = new Map(files.map((f) => ['/' + f.replace(/\/?index\.html$/, ''), read('dist/' + f)]));
const mapFile = 'dist/sitemap-0.xml';
const sitemap = read(mapFile);
const base = new URL(sitemap.match(/<loc>([^<]+)/)[1]).origin;
const indexed = new Set([...sitemap.matchAll(/<loc>([^<]+)/g)].map((m) => new URL(m[1]).pathname));
// Keep the launch date for the original translations and propagate newer page dates.
const translationLaunch = '2026-12-18';
const updatedSinceLaunch = new Map(
  Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g), ([, url, date]) => [
    new URL(url).pathname,
    date,
  ]).filter(([, date]) => date.slice(0, 10) > translationLaunch)
);
const posts = JSON.parse(read('dist/search-index.json'));
const routes = Object.keys(locales);
const pathFor = (lang, path) => (lang === 'ko' ? path : '/' + lang + (path === '/' ? '' : path));
const clean = (s) => s.replace(/\s+/g, ' ').trim();
const json = (data) => JSON.stringify(data).replace(/</g, '\\u003c');
function attr(node, key, value) {
  const item = node.attrs?.find((a) => a.name === key);
  if (value === undefined) return item?.value;
  if (value === null) node.attrs = node.attrs.filter((a) => a.name !== key);
  else if (item) item.value = value;
  else node.attrs.push({ name: key, value });
}
function text(node) {
  return node.nodeName === '#text' ? node.value : (node.childNodes ?? []).map(text).join(' ');
}
const warnings = new Set();
const newUrls = [];
for (const code of routes) {
  const original = code === 'ko';
  const words = JSON.parse(read('locales/' + code + '.json'));
  if (words.length !== keys.length) throw Error('Invalid dictionary for ' + code);
  const glossary = new Map(keys.map((key, i) => [key, words[i]]));
  function translate(s) {
    if (original || !s) return s;
    const key = clean(s);
    if (key.includes(', ') && key.split(', ').some((v) => glossary.has(v)) && !glossary.has(key))
      return key.split(', ').map(translate).join(', ');
    if (!key) return s;
    const value = glossary.get(key);
    if (value === undefined) {
      if (/[가-힣]/.test(key)) warnings.add(key.slice(0, 95));
      return s;
    }
    return s.replace(s.trim(), () => value);
  }
  const local = (value) => {
    if (original || !value || !(value.startsWith('/') || value.startsWith(base + '/')) || value.startsWith('//'))
      return value;
    const u = new URL(value, base);
    const path = u.pathname.replace(/\/$/, '') || '/';
    if (!documents.has(path)) return value;
    return (value.startsWith('/') ? '' : base) + pathFor(code, path) + u.search + u.hash;
  };
  function structured(obj) {
    if (Array.isArray(obj)) return obj.map(structured);
    if (!obj || typeof obj !== 'object') return typeof obj === 'string' ? translate(obj) : obj;
    if (obj['@type'] === 'Person')
      return { ...obj, ...(obj.description ? { description: translate(obj.description) } : {}) };
    if (obj['@type'] === 'WebSite') return { ...obj, inLanguage: routes };
    if ([base + '/#website', base + '/about#person'].includes(obj['@id'])) return obj;
    return Object.fromEntries(
      Object.entries(obj).map(([key, v]) => {
        if (key === 'inLanguage') return [key, code];
        if (['@id', 'url', 'item'].includes(key) && typeof v === 'string') return [key, local(v)];
        return [key, structured(v)];
      })
    );
  }
  const index = posts.map((p) => ({
    ...p,
    title: translate(p.title),
    excerpt: translate(p.excerpt),
    category: translate(p.category),
    tags: p.tags.map(translate),
    href: local(p.href),
  }));
  const messages = Object.fromEntries(
    [...keys.slice(513, 523), keys[51], keys[447], keys[191], '링크를 복사했습니다.', '이 링크를 복사하세요.'].map(
      (x) => [x, translate(x)]
    )
  );
  // Articles must be rendered before the full-text search page.
  for (const [path, html] of [...documents].sort(([a], [b]) => Number(a === '/search') - Number(b === '/search'))) {
    const doc = parse(html);
    let head, body;
    function visit(n) {
      const tag = n.tagName;
      if (tag === 'head') head = n;
      if (tag === 'noscript' && !original) {
        for (const child of n.childNodes)
          if (child.nodeName === '#text')
            child.value = child.value.replace(/>([^<>]+)</g, (_, value) => '>' + translate(value) + '<');
        return;
      }
      if (!original && tag === 'div' && attr(n, 'class')?.includes('grid-cols-[1.')) {
        attr(
          n,
          'class',
          attr(n, 'class') + ' ' + (attr(n, 'class').includes('1.5rem_') ? 'career-detail' : 'career-brief')
        );
      }
      if (tag === 'a' && attr(n, 'aria-label')?.startsWith('KORE.') && attr(n, 'href') === '/') attr(n, 'dir', 'ltr');
      if (tag === 'script') {
        if (!original && attr(n, 'type') === 'application/ld+json') {
          const raw = n.childNodes[0];
          raw.value = json(structured(JSON.parse(raw.value)));
        }
        return;
      }
      if (['style', 'code', 'pre', 'svg'].includes(tag)) return;
      if (n.nodeName === '#text') {
        n.value = translate(n.value);
        return;
      }
      if (tag === 'html') {
        attr(n, 'lang', code);
        attr(n, 'dir', code === 'ar' ? 'rtl' : 'ltr');
      }
      if (tag === 'a' && attr(n, 'data-language')) {
        const target = attr(n, 'data-language');
        attr(n, 'href', pathFor(target, path));
        attr(n, 'aria-current', target === code ? 'true' : null);
        return;
      }
      if (tag === 'summary' && attr(n, 'aria-label')?.startsWith('Language /')) {
        attr(n, 'aria-label', translate('Language') + ' / ' + code);
        n.childNodes.find((x) => x.nodeName === '#text' && clean(x.value) === 'KO').value = code.toUpperCase();
      }
      if (tag === 'meta' && attr(n, 'property') === 'og:locale') attr(n, 'content', locales[code]);
      if (tag === 'meta' && attr(n, 'property') === 'og:url') attr(n, 'content', base + pathFor(code, path));
      if (tag === 'link' && attr(n, 'rel') === 'canonical') attr(n, 'href', base + pathFor(code, path));
      if (tag === 'a' || tag === 'form' || tag === 'button') {
        for (const name of ['href', 'action', 'data-aw-url']) {
          const old = attr(n, name);
          if (!old) continue;
          if (!original && old.startsWith('mailto:') && old.includes('?')) {
            const fields = words.slice(523, 527).join(' — \r\n\r\n') + ' — ';
            attr(
              n,
              name,
              old.split('?')[0] + '?subject=' + encodeURIComponent(words[527]) + '&body=' + encodeURIComponent(fields)
            );
          } else attr(n, name, local(old));
        }
      }
      if (!original && attr(n, 'data-search-title')) {
        const i = posts.findIndex((p) => p.title === attr(n, 'data-search-title'));
        if (i >= 0) {
          const p = index[i];
          attr(n, 'data-search-title', p.title);
          attr(n, 'data-search-meta', [p.category, p.excerpt, ...p.tags].join(' '));
          attr(n, 'data-search-body', p.body);
        }
      }
      for (const a of n.attrs ?? [])
        if (['alt', 'title', 'aria-label', 'placeholder', 'content', 'data-aw-text'].includes(a.name))
          a.value = translate(a.value);
      if ((attr(n, 'class') || '').split(' ').includes('kore-post-body')) {
        body = n;
        localizeJournal(
          body,
          path,
          code,
          posts.some((p) => p.href === path && p.category === 'Journal')
        );
      }
      for (const child of n.childNodes ?? []) visit(child);
    }
    visit(doc);
    if (body && !original) {
      const i = posts.findIndex((p) => p.href === path);
      if (i >= 0) index[i].body = clean(text(body));
    }
    const alts = indexed.has(path)
      ? [...routes, 'x-default']
          .map(
            (lang) =>
              '<link rel="alternate" hreflang="' +
              lang +
              '" href="' +
              base +
              pathFor(lang === 'x-default' ? 'en' : lang, path) +
              '">'
          )
          .join('')
      : '';
    const extra = original ? '' : '<script id="kore-messages" type="application/json">' + json(messages) + '</script>';
    head.childNodes.push(...parseFragment(alts + extra).childNodes);
    const route = pathFor(code, path);
    write('dist' + (route === '/' ? '' : route) + '/index.html', serialize(doc));
    if (!original && indexed.has(path)) {
      const lastmod = updatedSinceLaunch.get(path) ?? translationLaunch;
      newUrls.push('<url><loc>' + base + route + '</loc><lastmod>' + lastmod + '</lastmod></url>');
    }
  }
  if (!original) write('dist/' + code + '/search-index.json', JSON.stringify(index));
}
write(mapFile, sitemap.replace('</urlset>', newUrls.join('') + '</urlset>'));
if (warnings.size) console.warn('Untranslated source strings:', [...warnings]);
console.log('Localized', documents.size, 'routes across', routes.length, 'languages.');
