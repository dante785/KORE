import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = 'dist';
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]
  );
}
function page(route) {
  const options =
    route === '/' ? [join(root, 'index.html')] : [join(root, route, 'index.html'), join(root, route + '.html')];
  const file = options.find(existsSync);
  if (!file) throw new Error('Missing page: ' + route);
  return file;
}
const required = ['/', 'home', 'about', 'contact'].map(page);
const articles = walk(root).filter((file) => file.startsWith(join(root, 'articles') + '/') && file.endsWith('.html'));
const pages = [
  ...new Set([
    ...required,
    ...articles,
    ...walk(root).filter(
      (file) => file.endsWith('.html') && /<header\b[^>]*\bkore-site-header\b/.test(readFileSync(file, 'utf8'))
    ),
  ]),
];
for (const file of pages) {
  const html = readFileSync(file, 'utf8');
  const css = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1]).join('\n');
  if (file === required[0]) {
    const cssBytes = Buffer.byteLength(css, 'utf8');
    if (cssBytes > 20000) throw new Error('Landing CSS exceeds 20 KB: ' + cssBytes);
    if (css.includes('.kore-cta') || css.includes('grid-template-columns')) {
      throw new Error('Shared application CSS leaked into landing page');
    }
    console.log('Landing inline CSS bytes: ' + cssBytes);
    if (
      !css.includes('.kore-welcome-action') ||
      !html.includes('href="/home"') ||
      (html.includes('kore-site-header') && /<header\b[^>]*\bkore-site-header\b/.test(html))
    ) {
      throw new Error('Landing validation failed: ' + file);
    }
  } else {
    if (
      !css.includes('.kore-cta') ||
      (!css.includes('.kore-site-header') && !css.includes('.sticky')) ||
      !css.includes('grid-template-columns')
    ) {
      throw new Error('Missing inline shared layout CSS: ' + file);
    }
  }
}
console.log('Verified inline layout CSS for ' + pages.length + ' HTML pages.');
