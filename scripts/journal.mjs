import { readFileSync, readdirSync } from 'node:fs';

const folder = new URL('../locales/journal/', import.meta.url);
const essays = new Map(
  readdirSync(folder)
    .filter((f) => f.endsWith('.json'))
    .map((f) => ['/articles/' + f.slice(0, -5), JSON.parse(readFileSync(new URL(f, folder), 'utf8'))])
);
const clean = (s) => s.replace(/\s+/g, ' ').trim();

// Merge only adjacent, identically formatted paragraphs consisting solely of this text.
function paragraph(node) {
  let child = node;
  if (child.parentNode.tagName === 'strong' && child.parentNode.childNodes.length === 1) child = child.parentNode;
  const p = child.parentNode;
  if (p.tagName !== 'p' || p.childNodes.length !== 1 || p.attrs.length || child.attrs?.length)
    throw Error('Review journal paragraph markup: ' + node.value);
  return p;
}

export function localizeJournal(body, path, code, isJournal) {
  const blocks = essays.get(path);
  if (code === 'ko') return;
  if (!blocks) {
    if (isJournal && code === 'en') console.warn('Missing contextual journal translations: ' + path);
    return;
  }
  const nodes = [];
  function collect(n) {
    if (['script', 'style', 'code', 'pre'].includes(n.tagName)) return;
    if (n.nodeName === '#text' && /[가-힣]/.test(n.value)) nodes.push(n);
    for (const child of n.childNodes ?? []) collect(child);
  }
  collect(body);
  let cursor = 0;
  for (const block of blocks) {
    const { source } = block;
    const value = block[code];
    const group = nodes.slice(cursor, cursor + source.length);
    if (
      !source.length ||
      source.some((s, i) => s !== clean(group[i]?.value ?? '')) ||
      !value?.trim() ||
      /[가-힣]/.test(value)
    )
      throw Error('Review journal translation ' + path + ' ' + code + ' at ' + cursor);
    const first = group[0];
    if (group.length > 1) {
      const [p, ...rest] = group.map(paragraph);
      const siblings = p.parentNode.childNodes;
      const start = siblings.indexOf(p);
      const next = siblings.slice(start + 1).filter((n) => n.nodeName !== '#text' || clean(n.value));
      if (rest.some((q, i) => q !== next[i] || q.childNodes[0].nodeName !== p.childNodes[0].nodeName))
        throw Error('Review journal structure ' + path + ' at ' + cursor);
      for (const q of rest) siblings.splice(siblings.indexOf(q), 1);
    }
    const previous = first.parentNode.childNodes[first.parentNode.childNodes.indexOf(first) - 1];
    const space = previous?.tagName === 'strong' && !['ja', 'zh'].includes(code) && !/^\s/.test(first.value);
    first.value = first.value.replace(first.value.trim(), () => (space ? ' ' : '') + value);
    cursor += group.length;
  }
  if (cursor !== nodes.length) throw Error('Missing journal passages: ' + path);
}
