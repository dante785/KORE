(() => {
  const form = document.querySelector('#kore-editor');
  if (!form) return;
  const body = form.elements.body,
    preview = document.querySelector('#kore-preview');
  const file = document.querySelector('#kore-upload'),
    status = document.querySelector('#kore-editor-status');
  const key = 'kore-local-article-draft-v1';
  let target = 'body';
  const message = (text) => {
    status.textContent = text;
  };
  function insert(before, after = '', placeholder = '') {
    const start = body.selectionStart,
      end = body.selectionEnd;
    const chosen = body.value.slice(start, end) || placeholder;
    body.setRangeText(before + chosen + after, start, end, 'end');
    body.focus();
    update();
  }
  function safeUrl(value) {
    if (/^\/(?!\/)/.test(value) && !value.includes('\\')) return value;
    try {
      const u = new URL(value);
      return ['http:', 'https:'].includes(u.protocol) ? u.href : null;
    } catch {
      return null;
    }
  }
  function el(tag, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function inline(parent, text) {
    const re = /(!?)\[([^\]\n]*)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|`([^`\n]+)`/g;
    let at = 0;
    for (const m of text.matchAll(re)) {
      parent.append(document.createTextNode(text.slice(at, m.index)));
      if (m[3]) {
        const url = safeUrl(m[3]);
        if (!url) parent.append(document.createTextNode(m[0]));
        else if (m[1]) {
          const image = el('img');
          image.src = url;
          image.alt = m[2];
          image.loading = 'lazy';
          parent.append(image);
        } else {
          const a = el('a', m[2]);
          a.href = url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          parent.append(a);
        }
      } else parent.append(el(m[4] ? 'strong' : m[5] ? 'em' : 'code', m[4] || m[5] || m[6]));
      at = m.index + m[0].length;
    }
    parent.append(document.createTextNode(text.slice(at)));
  }
  function update() {
    if (preview.hidden) return;
    preview.replaceChildren();
    const title = el('h1', form.elements.title.value);
    preview.append(title);
    const excerpt = el('p', form.elements.excerpt.value);
    preview.append(excerpt);
    const lines = body.value.split(/\r?\n/);
    let list = null,
      code = null,
      table = null;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith('~~~') || line.startsWith('```')) {
        if (code) {
          code = null;
        } else {
          const pre = el('pre');
          code = el('code');
          pre.append(code);
          preview.append(pre);
        }
        continue;
      }
      if (code) {
        code.append(document.createTextNode(line + '\n'));
        continue;
      }
      if (!line.trim()) {
        list = null;
        table = null;
        continue;
      }
      const heading = /^(#{1,6})\s+(.+)$/.exec(line);
      if (heading) {
        list = null;
        table = null;
        const h = el('h' + Math.min(6, heading[1].length));
        inline(h, heading[2]);
        preview.append(h);
        continue;
      }
      if (/^\s*[-*]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
        const tag = /^\s*\d+\./.test(line) ? 'OL' : 'UL';
        if (!list || list.tagName !== tag) {
          list = el(tag);
          preview.append(list);
        }
        const li = el('li');
        inline(li, line.replace(/^\s*(?:[-*]|\d+\.)\s+/, ''));
        list.append(li);
        continue;
      }
      list = null;
      if (line.startsWith('|') && line.endsWith('|')) {
        const cells = line
          .slice(1, -1)
          .split('|')
          .map((x) => x.trim());
        if (cells.every((x) => /^:?-{3,}:?$/.test(x))) continue;
        if (!table) {
          table = el('table');
          preview.append(table);
        }
        const row = el('tr');
        cells.forEach((t) => {
          const td = el(table.rows.length ? 'td' : 'th');
          inline(td, t);
          row.append(td);
        });
        table.append(row);
        continue;
      }
      table = null;
      const p = el('p');
      inline(p, line);
      preview.append(p);
    }
  }
  function draft() {
    const values = {};
    for (const f of form.elements)
      if (f.name && f.type !== 'file' && f.type !== 'submit')
        values[f.name] = f.type === 'checkbox' ? f.checked : f.value;
    try {
      localStorage.setItem(key, JSON.stringify(values));
      message('이 브라우저에 임시저장했습니다.');
    } catch {
      message('브라우저 저장 공간을 확인하세요.');
    }
  }
  function restore() {
    try {
      const data = JSON.parse(localStorage.getItem(key) || 'null');
      if (!data) {
        message('저장된 초안이 없습니다.');
        return;
      }
      if (!confirm('현재 입력 내용을 저장된 초안으로 바꿀까요?')) return;
      for (const [name, value] of Object.entries(data)) {
        const f = form.elements.namedItem(name);
        if (f && f.type !== 'file') {
          if (f.type === 'checkbox') f.checked = Boolean(value);
          else f.value = String(value);
        }
      }
      update();
      message('임시저장을 불러왔습니다.');
    } catch {
      message('임시저장을 읽을 수 없습니다.');
    }
  }
  async function upload(image, destination) {
    if (!image) return;
    if (image.size > 8 * 1024 * 1024) {
      message('이미지는 8MB 이하로 첨부하세요.');
      return;
    }
    if (!confirm('이미지는 공개 저장소에 저장됩니다. 업로드할까요?')) return;
    const alt = prompt('이미지 대체 텍스트 (ALT)를 입력하세요.', '');
    if (alt === null) return;
    message('이미지를 저장하는 중입니다.');
    const data = new FormData();
    data.append('image', image);
    try {
      const r = await fetch('/admin/upload', { method: 'POST', body: data, credentials: 'same-origin' });
      const v = await r.json();
      if (!r.ok || !v.url) throw Error(v.error || '업로드 실패');
      if (destination === 'cover') {
        form.elements.image.value = v.url;
        form.elements.imageAlt.value = alt;
      } else {
        const clean = alt.replace(/[[\]\r\n]/g, ' ');
        insert('\n![' + clean + '](' + v.url + ')\n');
      }
      message('이미지 저장 완료. 사이트에 표시되려면 배포가 완료되어야 합니다.');
      update();
    } catch (e) {
      message('이미지를 저장하지 못했습니다. ' + e.message);
    }
  }
  form.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.upload) {
      target = b.dataset.upload;
      file.click();
      return;
    }
    switch (b.dataset.format) {
      case 'h2':
        insert('\n## ', '\n', '소제목');
        break;
      case 'h3':
        insert('\n### ', '\n', '소제목');
        break;
      case 'bold':
        insert('**', '**', '강조');
        break;
      case 'italic':
        insert('*', '*', '텍스트');
        break;
      case 'link': {
        const u = prompt('링크 주소 (https://...)');
        if (u && safeUrl(u)) insert('[', '](' + u + ')', '링크');
        break;
      }
      case 'list':
        insert('\n- ', '\n', '목록');
        break;
      case 'table':
        insert('\n| 항목 | 설명 |\n| --- | --- |\n| 내용 | 내용 |\n');
        break;
      case 'code':
        insert('\n~~~\n', '\n~~~\n', '코드');
        break;
      case 'preview':
        preview.hidden = !preview.hidden;
        update();
        if (!preview.hidden) preview.scrollIntoView({ block: 'nearest' });
        break;
      case 'draft':
        draft();
        break;
      case 'restore':
        restore();
        break;
    }
  });
  file.addEventListener('change', () => {
    const image = file.files[0];
    file.value = '';
    void upload(image, target);
  });
  body.addEventListener('paste', (e) => {
    const image = Array.from(e.clipboardData?.files || []).find((f) => f.type.startsWith('image/'));
    if (image) {
      e.preventDefault();
      void upload(image, 'body');
    }
  });
  form.addEventListener('input', update);
  form.addEventListener('submit', () => message('발행 요청을 전송합니다.'));
})();
