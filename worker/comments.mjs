import { DurableObject } from 'cloudflare:workers';

const slugOk = (s) => typeof s === 'string' && s.length <= 100 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
const cursorOk = (s) => /^\d{1,15}$/.test(s || '') && Number.isSafeInteger(Number(s)) && Number(s) > 0;
const reply = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex, nofollow' },
  });
const normal = (s) => (typeof s === 'string' ? s.normalize('NFC').trim() : '');
const validComment = (d) =>
  d &&
  slugOk(d.slug) &&
  typeof d.name === 'string' &&
  d.name.length >= 1 &&
  d.name.length <= 40 &&
  typeof d.body === 'string' &&
  d.body.length >= 1 &&
  d.body.length <= 1000;

export class CommentStore extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(
      'CREATE TABLE IF NOT EXISTS comments (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL, name TEXT NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL)'
    );
    this.sql.exec('CREATE INDEX IF NOT EXISTS comments_slug_id ON comments(slug, id DESC)');
  }

  async fetch(req) {
    const url = new URL(req.url);
    const slug = url.searchParams.get('slug') || '';
    const before = url.searchParams.get('before') || '';
    if (before && !cursorOk(before)) return reply({ error: '잘못된 페이지입니다.' }, 400);
    if (req.method === 'GET' && (url.pathname === '/list' || url.pathname === '/admin-list')) {
      if (url.pathname === '/list' && !slugOk(slug)) return reply({ error: '게시글을 확인하세요.' }, 400);
      if (slug && !slugOk(slug)) return reply({ error: '게시글을 확인하세요.' }, 400);
      const limit = url.pathname === '/list' ? 30 : 50;
      const where = [],
        args = [];
      if (slug) {
        where.push('slug = ?');
        args.push(slug);
      }
      if (before) {
        where.push('id < ?');
        args.push(Number(before));
      }
      const rows = this.sql
        .exec(
          'SELECT id, slug, name, body, created_at FROM comments' +
            (where.length ? ' WHERE ' + where.join(' AND ') : '') +
            ' ORDER BY id DESC LIMIT ?',
          ...args,
          limit + 1
        )
        .toArray();
      const items = rows.slice(0, limit);
      return reply({ items, next: rows.length > limit ? String(items[items.length - 1].id) : null });
    }
    if (req.method === 'POST' && url.pathname === '/create') {
      const d = await req.json();
      if (!validComment(d)) return reply({ error: '이름과 댓글을 확인하세요.' }, 400);
      const at = new Date().toISOString();
      const row = this.sql
        .exec(
          'INSERT INTO comments(slug, name, body, created_at) VALUES (?, ?, ?, ?) RETURNING id, slug, name, body, created_at',
          d.slug,
          d.name,
          d.body,
          at
        )
        .one();
      return reply({ item: row }, 201);
    }
    if (req.method === 'POST' && url.pathname === '/delete') {
      const d = await req.json();
      if (!cursorOk(String(d?.id || ''))) return reply({ error: '댓글 번호를 확인하세요.' }, 400);
      const rows = this.sql.exec('DELETE FROM comments WHERE id = ? RETURNING id', Number(d.id)).toArray();
      return reply({ ok: rows.length === 1 }, rows.length ? 200 : 404);
    }
    return reply({ error: '페이지를 찾을 수 없습니다.' }, 404);
  }
}

const store = (env) => env.COMMENTS.get(env.COMMENTS.idFromName('kore-comments-v1'));
const storeRequest = (env, path, options) => store(env).fetch('https://comments.internal' + path, options);
async function readSmallJson(req) {
  const max = 8192;
  if (Number(req.headers.get('Content-Length') || 0) > max) throw new Error('size');
  if (!req.body) throw new Error('body');
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let size = 0,
    text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) {
        await reader.cancel();
        throw new Error('size');
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return JSON.parse(text);
  } finally {
    reader.releaseLock();
  }
}

async function publishedArticle(req, env, slug) {
  const target = new URL('/articles/' + slug, req.url);
  const res = await env.ASSETS.fetch(new Request(target, { method: 'GET' }));
  const ok = res.ok && (res.headers.get('Content-Type') || '').includes('text/html');
  if (res.body) await res.body.cancel();
  return ok;
}

export async function publicComments(req, env, sameOrigin) {
  try {
    if (!env.COMMENTS) return reply({ error: '댓글 서비스가 아직 준비되지 않았습니다.' }, 503);
    const url = new URL(req.url);
    const slug = url.searchParams.get('slug') || '';
    if (!slugOk(slug)) return reply({ error: '게시글을 확인하세요.' }, 400);
    if (req.method !== 'GET' && req.method !== 'POST') return reply({ error: '지원하지 않는 요청입니다.' }, 405);
    if (req.method === 'POST') {
      if (!sameOrigin(req)) return reply({ error: '잘못된 요청입니다.' }, 403);
      if (!(req.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json'))
        return reply({ error: '잘못된 요청 형식입니다.' }, 415);
      if (env.COMMENT_LIMIT) {
        const limited = await env.COMMENT_LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') || 'unknown' });
        if (!limited.success) return reply({ error: '잠시 후 다시 작성해 주세요.' }, 429);
      }
    }
    if (!(await publishedArticle(req, env, slug))) return reply({ error: '게시글을 찾을 수 없습니다.' }, 404);
    if (req.method === 'GET') {
      const params = new URLSearchParams({ slug });
      const before = url.searchParams.get('before');
      if (before) params.set('before', before);
      return storeRequest(env, '/list?' + params);
    }
    let data;
    try {
      data = await readSmallJson(req);
    } catch {
      return reply({ error: '댓글 입력 내용을 확인하세요.' }, 400);
    }
    if (!data || typeof data !== 'object' || data.website) return reply({ error: '잘못된 요청입니다.' }, 400);
    const d = { slug, name: normal(data.name), body: normal(data.body) };
    if (!validComment(d)) return reply({ error: '이름은 1~40자, 댓글은 1~1,000자로 입력해 주세요.' }, 400);
    // eslint-disable-next-line no-control-regex -- Reject unsafe control characters in user input.
    if (/[\r\n\u0000-\u001f\u007f]/.test(d.name) || /\u0000/.test(d.body))
      return reply({ error: '입력 형식을 확인하세요.' }, 400);
    return storeRequest(env, '/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(d),
    });
  } catch {
    return reply({ error: '댓글을 처리하지 못했습니다. 다시 시도해 주세요.' }, 503);
  }
}

export async function adminComments(req, env, { html, escape, redirect, toolbar }) {
  if (!env.COMMENTS)
    return html('댓글 관리', '<h1>댓글 관리</h1>' + toolbar + '<p>댓글 저장소 연결을 확인하세요.</p>', 503);
  const url = new URL(req.url);
  const slug = url.searchParams.get('slug') || '';
  if (slug && !slugOk(slug)) return html('댓글 관리', '<h1>잘못된 게시글입니다.</h1>' + toolbar, 400);
  if (req.method === 'POST' && url.pathname === '/admin/comments/delete') {
    const form = await req.formData();
    const id = String(form.get('id') || '');
    const selectedSlug = String(form.get('slug') || '');
    if (!cursorOk(id) || (selectedSlug && !slugOk(selectedSlug)))
      return html('댓글 관리', '<h1>잘못된 삭제 요청입니다.</h1>' + toolbar, 400);
    const res = await storeRequest(env, '/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (!res.ok && res.status !== 404) return html('댓글 관리', '<h1>댓글 삭제 실패</h1>' + toolbar, 502);
    const params = new URLSearchParams({ deleted: '1' });
    if (selectedSlug) params.set('slug', selectedSlug);
    return redirect('/admin/comments?' + params);
  }
  if (req.method !== 'GET' || url.pathname !== '/admin/comments')
    return html('댓글 관리', '<h1>잘못된 요청입니다.</h1>' + toolbar, 405);
  const params = new URLSearchParams();
  if (slug) params.set('slug', slug);
  const before = url.searchParams.get('before');
  if (before) params.set('before', before);
  const res = await storeRequest(env, '/admin-list?' + params);
  if (!res.ok)
    return html('댓글 관리', '<h1>댓글 목록을 불러오지 못했습니다.</h1>' + toolbar, res.status === 400 ? 400 : 502);
  const data = await res.json();
  const rows = data.items
    .map(
      (c) =>
        '<div class="entry"><div style="min-width:0;overflow-wrap:anywhere"><a href="/articles/' +
        escape(c.slug) +
        '" class="muted" style="font-size:12px">' +
        escape(c.slug) +
        '</a><p style="margin:5px 0"><strong>' +
        escape(c.name) +
        '</strong> <small>' +
        escape(new Date(c.created_at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })) +
        '</small></p><p style="white-space:pre-wrap;margin:0">' +
        escape(c.body) +
        '</p></div><form method="post" action="/admin/comments/delete" style="flex:none"><input type="hidden" name="id" value="' +
        escape(c.id) +
        '"><input type="hidden" name="slug" value="' +
        escape(slug) +
        '"><button type="submit" style="background:#b42318">삭제</button></form></div>'
    )
    .join('');
  const next = data.next
    ? '<p><a class="button secondary" href="/admin/comments?' +
      escape(new URLSearchParams({ ...(slug ? { slug } : {}), before: data.next }).toString()) +
      '">이전 댓글 더 보기</a></p>'
    : '';
  return html(
    '댓글 관리',
    '<h1>댓글 관리</h1>' +
      toolbar +
      (url.searchParams.has('deleted') ? '<p role="status">댓글 삭제 완료</p>' : '') +
      '<p class="muted">방문자가 남긴 댓글을 게시글별로 확인하고 삭제할 수 있습니다. 삭제는 공개 페이지에 바로 반영됩니다.</p><form method="get" action="/admin/comments" style="display:flex;gap:8px"><input name="slug" value="' +
      escape(slug) +
      '" placeholder="게시글 URL의 마지막 부분으로 필터링" aria-label="게시글 검색" maxlength="100"><button class="secondary" type="submit">검색</button></form>' +
      (slug || before ? '<p><a href="/admin/comments">전체 댓글 보기</a></p>' : '') +
      (rows || '<p class="muted">등록된 댓글이 없습니다.</p>') +
      next
  );
}
