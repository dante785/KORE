(() => {
  const form = document.querySelector('#kore-compose');
  if (!form) return;
  const body = document.querySelector('#visual-body'),
    source = form.elements.body,
    title = form.elements.title;
  const panel = document.querySelector('#publish-panel'),
    shade = document.querySelector('#panel-shade'),
    modal = document.querySelector('#preview-modal');
  const file = document.querySelector('#compose-image'),
    status = document.querySelector('#editor-status');
  let draftKey = 'kore-compose-draft:' + (form.elements.sha ? form.elements.slug.value : 'new');
  let dirty = false,
    savedRange = null,
    uploadTarget = 'body',
    uploading = false,
    saving = false;
  const message = (s) => {
    status.textContent = s;
  };
  const node = (tag, text) => {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const safeUrl = (s) => {
    if (/^\/(?!\/)/.test(s) && !s.includes('\\')) return s;
    try {
      const u = new URL(s);
      return ['http:', 'https:'].includes(u.protocol) ? u.href : null;
    } catch {
      return null;
    }
  };
  function appendInline(parent, text) {
    // Preserve each explicit break independently, without parsing arbitrary HTML.
    const segments = text.split(/(<br\s*\/?>)/gi);
    if (segments.length > 1) {
      for (const segment of segments) {
        if (/^<br\s*\/?>$/i.test(segment)) parent.append(node('br'));
        else if (segment) appendInline(parent, segment);
      }
      return;
    }
    const re = /(!?)\[([^\]\n]*)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*|~~([^~\n]+)~~|\*([^*\n]+)\*|`([^`\n]+)`/g;
    let at = 0;
    for (const m of text.matchAll(re)) {
      parent.append(document.createTextNode(text.slice(at, m.index)));
      if (m[3]) {
        const url = safeUrl(m[3]);
        if (!url) parent.append(document.createTextNode(m[0]));
        else if (m[1]) {
          const img = node('img');
          img.src = url;
          img.alt = m[2];
          parent.append(img);
        } else {
          const a = node('a', m[2]);
          a.href = url;
          a.dataset.originalHref = m[3];
          parent.append(a);
        }
      } else parent.append(node(m[4] ? 'strong' : m[5] ? 's' : m[6] ? 'em' : 'code', m[4] || m[5] || m[6] || m[7]));
      at = m.index + m[0].length;
    }
    parent.append(document.createTextNode(text.slice(at)));
  }
  const blankMarker = '<div class="kore-blank-line" aria-hidden="true"></div>';
  function isBlankMarker(line) {
    const normalized = line
      .trim()
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;|&#34;/gi, '"')
      .replace(/&amp;/gi, '&')
      .replace(/\\(["'])/g, '$1');
    return (
      /^(?:&nbsp;|&#160;|\u00a0)$/i.test(line.trim()) ||
      /^<div\s+class\s*=\s*["']kore-blank-line["']\s+aria-hidden\s*=\s*["']true["']\s*>\s*<\/div\s*>$/i.test(normalized)
    );
  }

  // Keep typography in a narrow, safe HTML subset when Markdown cannot express it.
  const fontStacks = {
    'Noto Sans KR': '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif',
    'Malgun Gothic': '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif',
    'Noto Serif KR': '"Noto Serif KR", "Batang", "AppleMyungjo", serif',
    Arial: 'Arial, "Noto Sans KR", "Malgun Gothic", sans-serif',
    Georgia: 'Georgia, "Noto Serif KR", "Batang", serif',
    monospace: 'monospace, Consolas, "D2Coding", "Noto Sans KR"',
  };
  const fontKey = (value) =>
    Object.keys(fontStacks).find(
      (key) =>
        key.toLowerCase() ===
        String(value || '')
          .split(',')[0]
          .trim()
          .replace(/["']/g, '')
          .toLowerCase()
    ) || '';
  const alignment = (value) =>
    ['left', 'center', 'right', 'justify'].includes(String(value || '').toLowerCase())
      ? String(value).toLowerCase()
      : '';
  const fontSize = (value) => {
    const m = /^(\d+(?:\.\d+)?)px$/.exec(String(value || ''));
    return m && Number(m[1]) >= 8 && Number(m[1]) <= 128 ? Number(m[1]) + 'px' : '';
  };
  let choosingTypography = false;
  const hasTypography = (n) =>
    n.nodeType === Node.ELEMENT_NODE &&
    (Boolean(
      fontKey(n.style?.fontFamily || n.getAttribute('face')) ||
      alignment(n.style?.textAlign || n.getAttribute('align')) ||
      fontSize(n.style?.fontSize)
    ) ||
      Array.from(n.children).some(hasTypography));
  const richTags = new Set([
    'p',
    'div',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'span',
    'font',
    'strong',
    'b',
    'em',
    'i',
    's',
    'strike',
    'del',
    'u',
    'br',
    'a',
    'img',
    'ul',
    'ol',
    'li',
    'blockquote',
    'pre',
    'code',
    'table',
    'thead',
    'tbody',
    'tfoot',
    'tr',
    'th',
    'td',
    'hr',
  ]);
  function safeRich(n) {
    if (n.nodeType === Node.TEXT_NODE) return document.createTextNode(n.textContent.replace(/\u200b/g, ''));
    if (n.nodeType !== Node.ELEMENT_NODE) return document.createDocumentFragment();
    const tag = n.tagName.toLowerCase();
    if (['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template'].includes(tag))
      return document.createDocumentFragment();
    const out = richTags.has(tag) ? node(tag === 'font' ? 'span' : tag) : document.createDocumentFragment();
    if (out.nodeType === Node.ELEMENT_NODE) {
      const font = fontKey(n.style?.fontFamily || n.getAttribute('face'));
      const align = alignment(n.style?.textAlign || n.getAttribute('align'));
      if (font) out.style.fontFamily = fontStacks[font];
      const size = fontSize(n.style?.fontSize);
      if (size) out.style.fontSize = size;
      if (align) out.style.textAlign = align;
      const weight = n.style?.fontWeight;
      if (weight && /^(normal|bold|[1-9]00)$/.test(weight)) out.style.fontWeight = weight;
      if (['normal', 'italic', 'oblique'].includes(n.style?.fontStyle)) out.style.fontStyle = n.style.fontStyle;
      if (
        /^(none|underline|line-through|underline line-through|line-through underline)$/.test(
          n.style?.textDecorationLine || ''
        )
      )
        out.style.textDecorationLine = n.style.textDecorationLine;
      if (tag === 'a') {
        const url = safeUrl(n.dataset.originalHref || n.getAttribute('href') || '');
        if (url) {
          out.href = url;
          out.dataset.originalHref = url;
        }
      }
      if (tag === 'img') {
        const url = safeUrl(n.dataset.savedSrc || n.getAttribute('src') || '');
        if (!url) return document.createDocumentFragment();
        out.setAttribute('src', url);
        out.alt = n.alt || '';
      }
      if (tag === 'ol' && /^\d{1,6}$/.test(n.getAttribute('start') || ''))
        out.setAttribute('start', n.getAttribute('start'));
      if (['td', 'th'].includes(tag))
        for (const attr of ['rowspan', 'colspan'])
          if (/^[1-9]\d?$/.test(n.getAttribute(attr) || '')) out.setAttribute(attr, n.getAttribute(attr));
      if (tag === 'code' && /^[a-zA-Z0-9_+-]+$/.test(n.dataset.language || ''))
        out.dataset.language = n.dataset.language;
    }
    for (const child of n.childNodes) out.append(safeRich(child));
    return out;
  }
  function renderRichLine(line, root) {
    if (
      !/^<(?:p|div|h[2-6]|span|font|blockquote|ul|ol|table)(?:\s|>)/i.test(line.trim()) ||
      !/(?:style|align|face)\s*=/i.test(line)
    )
      return false;
    const parsed = new DOMParser().parseFromString(line, 'text/html');
    if (!Array.from(parsed.body.children).some(hasTypography)) return false;
    for (const child of parsed.body.childNodes) root.append(safeRich(child));
    return true;
  }
  function richMarkdown(n) {
    const clean = safeRich(n);
    if (clean.nodeType !== Node.ELEMENT_NODE) return '';
    if (['SPAN', 'FONT', 'B', 'STRONG', 'I', 'EM', 'S', 'U', 'A'].includes(clean.tagName)) {
      const p = node('p');
      p.append(clean);
      return '\n\n' + p.outerHTML.replace(/\r?\n/g, '&#10;') + '\n\n';
    }
    return '\n\n' + clean.outerHTML.replace(/\r?\n/g, '&#10;') + '\n\n';
  }
  function renderMarkdown(raw, root) {
    root.replaceChildren();
    const lines = raw.replace(/\r\n/g, '\n').split('\n');
    let p = null,
      list = null,
      table = null,
      code = null,
      fence = '',
      quote = null;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i],
        fm = /^(\x60{3,}|~{3,})(.*)$/.exec(line);
      if (code) {
        if (fm && fm[1][0] === fence[0] && fm[1].length >= fence.length) {
          code = null;
          fence = '';
        } else code.append(document.createTextNode(line + '\n'));
        continue;
      }
      if (fm) {
        p = list = table = quote = null;
        const pre = node('pre');
        code = node('code');
        code.dataset.language = fm[2].trim();
        pre.append(code);
        root.append(pre);
        fence = fm[1];
        continue;
      }
      if (isBlankMarker(line)) {
        p = list = table = quote = null;
        const gap = node('p');
        gap.append(node('br'));
        root.append(gap);
        continue;
      }
      if (!line.trim()) {
        p = list = table = quote = null;
        continue;
      }
      if (renderRichLine(line, root)) {
        p = list = table = quote = null;
        continue;
      }
      const heading = /^(#{1,6})\s+(.+)$/.exec(line);
      if (heading) {
        p = list = table = quote = null;
        const h = node('h' + heading[1].length);
        appendInline(h, heading[2]);
        root.append(h);
        continue;
      }
      if (/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line)) {
        p = list = table = quote = null;
        root.append(node('hr'));
        continue;
      }
      const li = /^(\s*)([-*+]|\d+\.)\s+(.+)$/.exec(line);
      if (li) {
        p = table = quote = null;
        const tag = /\d/.test(li[2]) ? 'OL' : 'UL';
        if (!list || list.tagName !== tag) {
          list = node(tag);
          root.append(list);
        }
        const item = node('li');
        appendInline(item, li[3]);
        list.append(item);
        continue;
      }
      list = null;
      if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
        p = quote = null;
        const cells = line
          .trim()
          .slice(1, -1)
          .split(/(?<!\\)\|/)
          .map((x) => x.trim());
        if (cells.every((x) => /^:?-{3,}:?$/.test(x))) continue;
        if (!table) {
          table = node('table');
          root.append(table);
        }
        const row = node('tr');
        cells.forEach((t) => {
          const cell = node(table.rows.length ? 'td' : 'th');
          appendInline(cell, t);
          row.append(cell);
        });
        table.append(row);
        continue;
      }
      table = null;
      if (line.startsWith('>')) {
        p = null;
        if (!quote) {
          quote = node('blockquote');
          root.append(quote);
        }
        const content = line.replace(/^>[ \t]?/, '');
        // A bare quote prefix separates paragraphs; never render it as an extra empty paragraph.
        if (!content.trim()) continue;
        const q = node('p');
        // Old drafts may contain internal spacing markup inside quotes.
        if (isBlankMarker(content)) q.append(node('br'));
        else appendInline(q, content);
        quote.append(q);
        continue;
      }
      quote = null;
      if (!p) {
        p = node('p');
        root.append(p);
      } else if (p.lastChild?.nodeName !== 'BR') p.append(document.createTextNode(' '));
      const hardBreak = / {2,}$|\\$/.test(line);
      appendInline(p, hardBreak ? line.replace(/ {2,}$|\\$/, '') : line);
      if (hardBreak) p.append(node('br'));
    }
  }
  const escapeMd = (s) => s.replace(/\\/g, '\\\\').replace(/([*_[\]~\x60])/g, '\\$1');
  // CommonMark delimiters cannot enclose leading or trailing whitespace.
  function wrapEmphasis(value, marker) {
    const leading = value.match(/^\s*/u)[0];
    const rest = value.slice(leading.length);
    const trailing = rest.match(/\s*$/u)[0];
    const core = rest.slice(0, rest.length - trailing.length);
    return core ? leading + marker + core + marker + trailing : value;
  }
  function serializeQuote(value) {
    return value
      .trim()
      .replace(/\n{3,}/g, '\n\n')
      .split('\n')
      .map((line) => (isBlankMarker(line) ? '> <br>' : line.trim() ? '> ' + line : '>'))
      .join('\n');
  }
  function normalizeQuoteMarkers(raw) {
    let fence = null;
    return raw
      .split('\n')
      .map((line) => {
        const fm = /^[ \t]*(\x60{3,}|~{3,})/.exec(line);
        if (fm) {
          if (!fence) fence = fm[1];
          else if (fm[1][0] === fence[0] && fm[1].length >= fence.length) fence = null;
          return line;
        }
        if (fence || !line.startsWith('>')) return line;
        const content = line.replace(/^>[ \t]?/, '');
        return isBlankMarker(content) ? '> <br>' : line;
      })
      .join('\n');
  }
  function md(n) {
    if (n.nodeType === Node.TEXT_NODE) return escapeMd(n.textContent.replace(/\u200b/g, ''));
    if (n.nodeType !== Node.ELEMENT_NODE) return '';
    const tag = n.tagName.toLowerCase(),
      inner = () => Array.from(n.childNodes).map(md).join('');
    if (hasTypography(n)) return richMarkdown(n);
    if (tag === 'br') return '<br>';
    if (tag === 'img') {
      const url = safeUrl(n.dataset.savedSrc || n.getAttribute('src') || '');
      return url ? '![' + escapeMd(n.alt) + '](' + url.replace(/\)/g, '%29') + ')' : '';
    }
    if (tag === 'a') {
      const url = safeUrl(n.dataset.originalHref || n.getAttribute('href') || '');
      return url ? '[' + inner() + '](' + url.replace(/\)/g, '%29') + ')' : inner();
    }
    if (['b', 'strong'].includes(tag)) return wrapEmphasis(inner(), '**');
    if (['i', 'em'].includes(tag)) return wrapEmphasis(inner(), '*');
    if (['s', 'strike', 'del'].includes(tag)) return wrapEmphasis(inner(), '~~');
    if (tag === 'pre') {
      const raw = n.textContent.replace(/\n$/, '');
      let fence = '~~~';
      while (raw.includes(fence)) fence += '~';
      const lang = (n.querySelector('code')?.dataset.language || '').replace(/[^a-zA-Z0-9_+-]/g, '');
      return '\n\n' + fence + lang + '\n' + raw + '\n' + fence + '\n\n';
    }
    if (tag === 'code') {
      let fence = '\x60';
      while (n.textContent.includes(fence)) fence += '\x60';
      return fence + n.textContent + fence;
    }
    if (/^h[1-6]$/.test(tag)) return '\n\n' + '#'.repeat(Math.max(2, Number(tag[1]))) + ' ' + inner().trim() + '\n\n';
    if (tag === 'hr') return '\n\n---\n\n';
    if (tag === 'blockquote') return '\n\n' + serializeQuote(inner()) + '\n\n';
    if (tag === 'ul' || tag === 'ol')
      return (
        '\n\n' +
        Array.from(n.children)
          .filter((x) => x.tagName === 'LI')
          .map(
            (li, i) =>
              (tag === 'ol' ? i + 1 + '. ' : '- ') +
              Array.from(li.childNodes).map(md).join('').trim().replace(/\n/g, '\n  ')
          )
          .join('\n') +
        '\n\n'
      );
    if (tag === 'table') {
      const rows = Array.from(n.rows).map((row) =>
        Array.from(row.cells).map((cell) =>
          Array.from(cell.childNodes)
            .map(md)
            .join('')
            .trim()
            .replace(/\n+/g, ' ')
            .replace(/(?<!\\)\|/g, '\\|')
        )
      );
      if (!rows.length) return '';
      const width = Math.max(...rows.map((r) => r.length));
      const row = (r) => '| ' + Array.from({ length: width }, (_, i) => r[i] || '').join(' | ') + ' |';
      return (
        '\n\n' + row(rows[0]) + '\n' + row(Array(width).fill('---')) + '\n' + rows.slice(1).map(row).join('\n') + '\n\n'
      );
    }
    if (tag === 'p' || tag === 'div') {
      const blockChildren = Array.from(n.childNodes).some(
        (x) =>
          x.nodeType === Node.ELEMENT_NODE &&
          ['DIV', 'P', 'H2', 'H3', 'H4', 'PRE', 'UL', 'OL', 'TABLE', 'BLOCKQUOTE'].includes(x.tagName)
      );
      if (blockChildren) return '\n\n' + inner() + '\n\n';
      const meaningful = Boolean(n.textContent.replace(/\u00a0/g, ' ').trim()) || Boolean(n.querySelector?.('img,hr'));
      if (!meaningful) {
        const count = Math.max(
          1,
          n.querySelectorAll?.('br').length || Array.from(n.childNodes).filter((x) => x.tagName === 'BR').length
        );
        return '\n\n' + Array(count).fill(blankMarker).join('\n\n') + '\n\n';
      }
      return '\n\n' + inner().trim() + '\n\n';
    }
    return inner();
  }
  function sync() {
    if (dirty) {
      const chunks = Array.from(body.childNodes).map(md);
      source.value = chunks
        .map((chunk, i) => (chunk.startsWith('\n\n') && chunks[i - 1]?.endsWith('\n\n') ? chunk.slice(2) : chunk))
        .join('')
        .trim();
    }
    source.value = normalizeQuoteMarkers(source.value);
    document.querySelector('#compose-count').textContent = (body.innerText || '').length + '자';
  }
  function resizeTitle() {
    title.style.height = 'auto';
    title.style.height = Math.max(50, title.scrollHeight) + 'px';
  }
  function capture() {
    if (choosingTypography) return;
    const s = getSelection();
    if (s?.rangeCount && body.contains(s.anchorNode) && body.contains(s.focusNode))
      savedRange = s.getRangeAt(0).cloneRange();
  }
  function focusBody() {
    const previous = savedRange?.cloneRange();
    body.focus();
    const s = getSelection();
    if (previous && body.contains(previous.commonAncestorContainer)) {
      s.removeAllRanges();
      s.addRange(previous);
    } else {
      const r = document.createRange();
      r.selectNodeContents(body);
      r.collapse(false);
      s.removeAllRanges();
      s.addRange(r);
    }
  }
  function insert(n) {
    focusBody();
    const s = getSelection();
    if (!s.rangeCount) return;
    const r = s.getRangeAt(0);
    r.deleteContents();
    r.insertNode(n);
    r.setStartAfter(n);
    r.collapse(true);
    s.removeAllRanges();
    s.addRange(r);
    capture();
    changed();
  }
  function changed() {
    dirty = true;
    sync();
    states();
  }
  const toggleCmds = [
    'bold',
    'italic',
    'strikeThrough',
    'insertUnorderedList',
    'insertOrderedList',
    'justifyLeft',
    'justifyCenter',
    'justifyRight',
    'justifyFull',
  ];
  function states() {
    const s = getSelection();
    if (choosingTypography || !s?.anchorNode || !body.contains(s.anchorNode) || document.activeElement !== body) return;
    for (const cmd of toggleCmds) {
      const b = form.querySelector('[data-cmd="' + cmd + '"]');
      b?.setAttribute('aria-pressed', String(document.queryCommandState(cmd)));
    }
    const block = String(document.queryCommandValue('formatBlock') || 'p')
      .replace(/[<>]/g, '')
      .toLowerCase();
    const sel = document.querySelector('#paragraph-style');
    if ([...sel.options].some((o) => o.value === block)) sel.value = block;
    const font = document.querySelector('#font-family'),
      size = document.querySelector('#font-size');
    const anchor = s.anchorNode.nodeType === Node.ELEMENT_NODE ? s.anchorNode : s.anchorNode.parentElement;
    const computed = getComputedStyle(anchor);
    if (font) font.value = fontKey(computed.fontFamily);
    if (size) {
      const px = Math.round(parseFloat(computed.fontSize));
      size.value = px >= 8 && px <= 128 ? String(px) : '';
    }
  }
  // Keep the selection intact across native dropdown focus and apply exact CSS to text nodes.
  function applyTypography(property, value) {
    focusBody();
    const selection = getSelection();
    if (!selection?.rangeCount) {
      choosingTypography = false;
      return;
    }
    const range = selection.getRangeAt(0).cloneRange();
    const collapsed = range.collapsed;
    if (collapsed) {
      const anchor =
        range.startContainer.nodeType === Node.ELEMENT_NODE ? range.startContainer : range.startContainer.parentElement;
      const block = anchor.closest('p,div,h1,h2,h3,h4,h5,h6,li,blockquote,td,th,pre');
      if (block && block !== body && body.contains(block) && block.textContent.replace(/\u200b/g, '').trim()) {
        range.selectNodeContents(block);
      } else {
        const span = node('span');
        span.style[property] = value;
        span.append(document.createTextNode('\u200b'));
        range.insertNode(span);
        range.setStart(span.firstChild, 1);
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
        choosingTypography = false;
        capture();
        changed();
        return;
      }
    }
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT),
      segments = [];
    while (walker.nextNode()) {
      const text = walker.currentNode;
      if (!text.length || !range.intersectsNode(text)) continue;
      const start = text === range.startContainer ? range.startOffset : 0;
      const end = text === range.endContainer ? range.endOffset : text.length;
      if (end > start) segments.push({ text, start, end });
    }
    const spans = [];
    for (const { text, start, end } of segments) {
      if (end < text.length) text.splitText(end);
      const part = start ? text.splitText(start) : text;
      const span = node('span');
      span.style[property] = value;
      part.replaceWith(span);
      span.append(part);
      spans.push(span);
    }
    if (spans.length) {
      const next = document.createRange();
      next.setStart(spans[0].firstChild, 0);
      const last = spans[spans.length - 1].firstChild;
      next.setEnd(last, last.length);
      if (collapsed) next.collapse(false);
      selection.removeAllRanges();
      selection.addRange(next);
    }
    choosingTypography = false;
    capture();
    changed();
  }
  function selectedTags() {
    return [
      ...new Set(
        form.elements.tags.value
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean)
      ),
    ].join(', ');
  }
  function showPanel() {
    panel.hidden = false;
    shade.hidden = false;
    panel.querySelector('input[type=radio]')?.focus();
  }
  function closePanel() {
    panel.hidden = true;
    shade.hidden = true;
  }
  function preview() {
    sync();
    const dest = document.querySelector('#preview-content');
    dest.replaceChildren(
      node('h1', title.value),
      Object.assign(node('p', form.elements.excerpt.value), { className: 'preview-excerpt' })
    );
    dest.append(...[...body.childNodes].map((n) => n.cloneNode(true)));
    modal.hidden = false;
  }
  function snapshot() {
    sync();
    const data = {};
    for (const f of form.elements)
      if (f.name && f.type !== 'file' && f.type !== 'submit' && f.type !== 'button') {
        if (f.type === 'radio') {
          if (f.checked) data[f.name] = f.value;
        } else if (f.type === 'checkbox') {
          if (f.name.startsWith('topic-')) {
            if (f.checked) (data[f.name] ||= []).push(f.value);
          } else data[f.name] = f.checked;
        } else data[f.name] = f.value;
      }
    return data;
  }
  function local() {
    try {
      localStorage.setItem(draftKey, JSON.stringify(snapshot()));
      message('임시저장 완료');
    } catch {
      message('임시저장 실패: 브라우저 저장 공간을 확인하세요.');
    }
  }
  function restore() {
    try {
      const data = JSON.parse(localStorage.getItem(draftKey) || 'null');
      if (!data) {
        message('저장된 글이 없습니다.');
        return;
      }
      if (!confirm('현재 내용을 임시저장된 글로 바꿀까요?')) return;
      for (const f of form.elements) {
        if (!f.name || f.name === 'sha' || f.name === 'intent' || (f.name === 'slug' && form.elements.sha)) continue;
        if (!(f.name in data)) {
          if (f.type === 'checkbox' || f.type === 'radio') f.checked = false;
          continue;
        }
        const v = data[f.name];
        if (f.type === 'radio') f.checked = f.value === v;
        else if (f.type === 'checkbox') f.checked = Array.isArray(v) ? v.includes(f.value) : Boolean(v);
        else if (f.type !== 'file') f.value = v;
      }
      if (data.category && !['Insights', 'Tips', 'Industry News', 'Journal'].includes(data.category)) {
        form.elements.category.value = 'Insights';
        const tags = form.elements.tags.value
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean);
        if (data.category !== 'Research') tags.push(data.category);
        form.elements.tags.value = [...new Set(tags)].join(', ');
      }
      renderMarkdown(source.value, body);
      dirty = false;
      resizeTitle();
      sync();
      message('임시저장 불러오기 완료');
    } catch {
      message('임시저장 내용을 읽을 수 없습니다.');
    }
  }
  async function upload(image, destination) {
    if (!image || uploading) return;
    if (image.size > 8 * 1024 * 1024) {
      message('8MB 이하의 사진을 선택하세요.');
      return;
    }
    if (!confirm('사진은 공개 GitHub 저장소에 업로드됩니다. 계속할까요?')) return;
    const alt = prompt('이미지 대체 텍스트 (ALT)', '');
    if (alt === null) return;
    uploading = true;
    message('사진 업로드 중');
    try {
      const data = new FormData();
      data.append('image', image);
      const r = await fetch('/admin/upload', { method: 'POST', body: data, credentials: 'same-origin' });
      const v = await r.json();
      if (!r.ok || !v.url) throw Error(v.error || '업로드 실패');
      if (destination === 'cover') {
        form.elements.image.value = v.url;
        form.elements.imageAlt.value = alt;
      } else {
        const img = node('img');
        img.src = URL.createObjectURL(image);
        img.dataset.savedSrc = v.url;
        img.alt = alt;
        const p = node('p');
        p.append(img);
        insert(p);
      }
      message('사진 저장 완료');
    } catch (e) {
      message('사진 업로드 실패: ' + e.message);
    } finally {
      uploading = false;
    }
  }
  const resultDialog = document.querySelector('#save-result');
  const resultTitle = document.querySelector('#save-result-title'),
    resultMessage = document.querySelector('#save-result-message'),
    resultIcon = document.querySelector('#save-result-icon');
  const resultClose = document.querySelector('#save-result-close'),
    resultList = document.querySelector('#save-result-list'),
    resultView = document.querySelector('#save-result-view'),
    resultRecheck = document.querySelector('#save-result-recheck');
  let lastSave = null,
    checkGeneration = 0;
  function result(state, heading, description) {
    resultDialog.dataset.state = state;
    resultTitle.textContent = heading;
    resultMessage.textContent = description;
    resultIcon.textContent = state === 'success' ? '✓' : state === 'error' ? '!' : state === 'unknown' ? '?' : '';
    resultClose.disabled = state === 'saving';
    resultList.hidden = !lastSave || state === 'saving';
    resultView.hidden = !lastSave?.url || state !== 'success';
    if (lastSave?.url) resultView.href = lastSave.url;
    resultRecheck.hidden = !lastSave?.revision || state !== 'pending';
    if (!resultDialog.open) resultDialog.showModal();
  }
  resultDialog.addEventListener('cancel', (e) => {
    if (saving) e.preventDefault();
  });
  async function checkPublication(poll = false) {
    if (!lastSave?.url || !lastSave.revision) return;
    const current = lastSave,
      generation = ++checkGeneration;
    const rounds = poll ? 15 : 1;
    for (let i = 0; i < rounds; i++) {
      if (generation !== checkGeneration || lastSave !== current) return;
      try {
        const u = new URL(current.url, location.origin);
        u.searchParams.set('_kore_check', String(Date.now()));
        const r = await fetch(u, { cache: 'no-store', credentials: 'same-origin' });
        if (r.ok) {
          const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
          if (doc.querySelector('[data-kore-revision]')?.getAttribute('data-kore-revision') === current.revision) {
            if (generation !== checkGeneration) return;
            if (resultDialog.open)
              result('success', '발행 완료', '저장한 최신 내용이 실제 게시글 페이지에 반영된 것을 확인했습니다.');
            else {
              resultDialog.dataset.state = 'success';
              resultView.hidden = false;
              resultRecheck.hidden = true;
            }
            message('발행 완료');
            return;
          }
        }
      } catch {
        /* Optional operation failed; continue with the remaining workflow. */
      }
      if (i < rounds - 1) await new Promise((resolve) => setTimeout(resolve, 4000));
    }
    if (generation !== checkGeneration) return;
    if (resultDialog.open)
      result(
        'pending',
        '저장 완료 · 배포 확인 중',
        'GitHub 저장은 성공했습니다. 공개 페이지에서는 아직 이번 수정본이 확인되지 않았습니다. 배포 상태 확인 버튼으로 다시 확인할 수 있습니다.'
      );
    message('저장 완료 / 배포 미확인');
  }
  async function submitArticle(e) {
    e.preventDefault();
    if (saving || uploading) {
      message('진행 중인 작업이 완료된 후 저장하세요.');
      return;
    }
    sync();
    if (!form.elements.category.value && form.elements.intent.value !== 'draft') {
      showPanel();
      result('error', '발행할 수 없습니다', '게시 영역과 세부 주제를 선택하세요.');
      return;
    }
    form.elements.tags.value = selectedTags();
    try {
      localStorage.setItem(draftKey, JSON.stringify(snapshot()));
    } catch {
      if (!confirm('브라우저 임시저장에 실패했습니다. 발행을 계속할까요?')) return;
    }
    const payload = new FormData(form);
    const isDraft = payload.get('intent') === 'draft';
    saving = true;
    lastSave = null;
    checkGeneration++;
    result('saving', isDraft ? '임시저장 중' : '발행 요청 중', '게시글을 GitHub에 저장하고 있습니다.');
    try {
      const r = await fetch('/admin/save', {
        method: 'POST',
        body: payload,
        headers: { Accept: 'application/json' },
        credentials: 'same-origin',
      });
      let data;
      try {
        data = await r.json();
      } catch {
        result(
          'unknown',
          '저장 결과 확인 필요',
          r.status === 401 || r.status === 403
            ? '로그인 세션 또는 접근 권한을 확인하세요. 작성 내용은 화면에 유지됩니다.'
            : '서버 응답을 확인하지 못했습니다. 글 목록에서 저장 여부를 먼저 확인하세요.'
        );
        return;
      }
      if (!r.ok || !data.ok) {
        result(
          'error',
          isDraft ? '임시저장 실패' : '발행 실패',
          data.error || '서버에 저장하지 못했습니다. 작성 내용은 유지됩니다.'
        );
        return;
      }
      lastSave = data;
      if (data.sha && /^[a-f0-9]{40}$/.test(data.sha)) {
        let sha = form.elements.namedItem('sha');
        if (!sha) {
          sha = node('input');
          sha.type = 'hidden';
          sha.name = 'sha';
          form.append(sha);
        }
        sha.value = data.sha;
        form.elements.slug.value = data.slug;
        form.elements.slug.readOnly = true;
        form.dataset.published = String(!data.draft);
        try {
          history.replaceState(null, '', data.editUrl);
        } catch {
          /* Optional operation failed; continue with the remaining workflow. */
        }
        try {
          localStorage.removeItem(draftKey);
        } catch {
          /* Optional operation failed; continue with the remaining workflow. */
        }
        draftKey = 'kore-compose-draft:' + data.slug;
      } else {
        result(
          'pending',
          '저장 완료',
          '저장소가 성공 응답을 반환했습니다. 글 목록에서 최신 글을 다시 열어 수정하세요.'
        );
        return;
      }
      closePanel();
      if (data.draft) {
        result('success', '임시저장 완료', '게시글을 저장했습니다. 글 목록의 임시저장 탭에서 확인할 수 있습니다.');
        message('임시저장 완료');
      } else {
        result(
          'pending',
          '저장 완료 · 배포 확인 중',
          'GitHub 저장에 성공했습니다. 공개 페이지에 이번 수정본이 반영됐는지 확인하고 있습니다.'
        );
        message('저장 완료 / 배포 확인 중');
        void checkPublication(true);
      }
    } catch {
      result(
        'unknown',
        '저장 결과 확인 필요',
        '연결이 끊겼거나 응답을 받지 못했습니다. 중복 발행을 피하려면 글 목록을 먼저 확인하세요. 작성 내용은 유지됩니다.'
      );
    } finally {
      saving = false;
      resultClose.disabled = false;
      form.elements.intent.value = 'publish';
    }
  }
  function perform(cmd) {
    if (cmd === 'resultclose') {
      if (!saving) resultDialog.close();
      return;
    }
    if (cmd === 'recheck') {
      void checkPublication(false);
      return;
    }
    if (
      ['settings', 'close', 'preview', 'previewclose', 'local', 'restore', 'serverdraft', 'cover', 'image'].includes(
        cmd
      )
    ) {
      if (cmd === 'settings') {
        form.elements.intent.value = 'publish';
        showPanel();
      }
      if (cmd === 'close') closePanel();
      if (cmd === 'preview') preview();
      if (cmd === 'previewclose') modal.hidden = true;
      if (cmd === 'local') local();
      if (cmd === 'restore') restore();
      if (cmd === 'cover' || cmd === 'image') {
        uploadTarget = cmd === 'cover' ? 'cover' : 'body';
        file.click();
      }
      if (cmd === 'serverdraft') {
        if (saving || uploading) {
          message('진행 중인 작업이 완료된 후 저장하세요.');
          return;
        }
        if (form.dataset.published === 'true') {
          local();
          message('수정 내용을 이 브라우저에 임시저장했습니다. 공개 글은 유지됩니다.');
          return;
        }
        if (
          !confirm('임시저장한 글은 사이트에 공개되지 않지만 공개 GitHub 저장소에서는 열람될 수 있습니다. 저장할까요?')
        )
          return;
        if (!title.value.trim()) {
          title.value = '제목 없는 글';
          resizeTitle();
        }
        if (!form.elements.slug.value.trim()) form.elements.slug.value = 'draft-' + crypto.randomUUID();
        if (!form.elements.publishDate.value)
          form.elements.publishDate.value = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
        form.elements.intent.value = 'draft';
        if (!form.checkValidity()) {
          showPanel();
          form.reportValidity();
          form.elements.intent.value = 'publish';
          return;
        }
        local();
        form.requestSubmit();
      }
      return;
    }
    focusBody();
    if (cmd === 'link') {
      const url = prompt('링크 주소 (https://...)');
      const valid = url && safeUrl(url);
      if (valid) {
        const a = node('a', getSelection()?.toString() || valid);
        a.href = valid;
        a.dataset.originalHref = valid;
        insert(a);
      }
      return;
    }
    if (cmd === 'table') {
      const rows = Number(prompt('행 수 (1~20)', '3')),
        cols = Number(prompt('열 수 (1~8)', '2'));
      if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < 1 || rows > 20 || cols < 1 || cols > 8) return;
      const table = node('table');
      for (let i = 0; i < rows; i++) {
        const tr = table.insertRow();
        for (let j = 0; j < cols; j++) {
          const td = node(i === 0 ? 'th' : 'td', i === 0 ? '제목' : '내용');
          tr.append(td);
        }
      }
      insert(table);
      return;
    }
    if (cmd === 'quote') {
      document.execCommand('formatBlock', false, 'blockquote');
    } else if (cmd === 'rule') {
      insert(node('hr'));
      return;
    } else if (cmd === 'code') {
      const pre = node('pre'),
        code = node('code', getSelection()?.toString() || '코드를 입력하세요.');
      pre.append(code);
      insert(pre);
      return;
    } else if (cmd === 'inlinecode') {
      insert(node('code', getSelection()?.toString() || '코드'));
      return;
    } else document.execCommand(cmd, false, null);
    capture();
    changed();
  }
  form.addEventListener('mousedown', (e) => {
    if (e.target.closest('.compose-tools button,.format-tools button')) e.preventDefault();
  });
  form.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-cmd]');
    if (b) perform(b.dataset.cmd);
  });
  document.querySelector('#paragraph-style').addEventListener('change', (e) => {
    focusBody();
    document.execCommand('formatBlock', false, e.target.value);
    capture();
    changed();
  });
  const fontSelect = document.querySelector('#font-family'),
    sizeSelect = document.querySelector('#font-size');
  for (const control of [fontSelect, sizeSelect]) {
    control.addEventListener('pointerdown', () => {
      capture();
      choosingTypography = true;
    });
    control.addEventListener('focus', () => {
      choosingTypography = true;
    });
    control.addEventListener('blur', () => {
      choosingTypography = false;
    });
  }
  fontSelect.addEventListener('change', (e) => {
    const chosen = e.target.value;
    if (fontStacks[chosen]) applyTypography('fontFamily', fontStacks[chosen]);
    else choosingTypography = false;
  });
  sizeSelect.addEventListener('change', (e) => {
    const size = Number(e.target.value);
    if (Number.isInteger(size) && size >= 8 && size <= 128) applyTypography('fontSize', size + 'px');
    else choosingTypography = false;
  });
  document.addEventListener('selectionchange', () => {
    capture();
    states();
  });
  body.addEventListener('focus', () => {
    try {
      document.execCommand('defaultParagraphSeparator', false, 'p');
    } catch {
      /* Optional operation failed; continue with the remaining workflow. */
    }
  });
  body.addEventListener('input', changed);
  title.addEventListener('input', resizeTitle);
  body.addEventListener('paste', (e) => {
    e.preventDefault();
    const image = [...e.clipboardData.files].find((f) => f.type.startsWith('image/'));
    if (image) {
      void upload(image, 'body');
      return;
    }
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
    changed();
  });
  body.addEventListener('drop', (e) => {
    e.preventDefault();
    const img = [...e.dataTransfer.files].find((f) => f.type.startsWith('image/'));
    if (img) void upload(img, 'body');
  });
  file.addEventListener('change', () => {
    const f = file.files[0];
    file.value = '';
    void upload(f, uploadTarget);
  });
  shade.addEventListener('click', closePanel);
  form.addEventListener('submit', submitArticle);
  form.addEventListener(
    'invalid',
    (e) => {
      if (panel.contains(e.target)) showPanel();
    },
    true
  );
  panel.querySelector('button[type=submit]').addEventListener('click', () => {
    form.elements.intent.value = 'publish';
  });
  renderMarkdown(source.value, body);
  resizeTitle();
  sync();
  if (document.querySelector('.compose-error')) {
    showPanel();
    result('error', '저장 실패', document.querySelector('.compose-error').textContent);
  }
})();
