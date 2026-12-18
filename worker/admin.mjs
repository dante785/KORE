import { localizedAsset } from './language.mjs';
import {
  parsePost,
  postFields,
  readFields,
  validateFields,
  serializePost,
  editorPage,
  composeHead,
} from './editor-ui.mjs';
import { siteSettings } from './site-settings.mjs';
import { publicComments, adminComments } from './comments.mjs';
export { CommentStore } from './comments.mjs';
const repo = 'dante785/KORE';
const enc = new TextEncoder();
const cookieName = '__Host-kore-admin';
const ttl = 8 * 60 * 60;
const escape = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
const base64 = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
};
const hex = (bytes) => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
const configured = (env) =>
  typeof env.ADMIN_PASSWORD === 'string' &&
  env.ADMIN_PASSWORD.length >= 24 &&
  typeof env.GITHUB_TOKEN === 'string' &&
  Boolean(env.GITHUB_TOKEN.trim());
async function sign(value, env) {
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(env.ADMIN_PASSWORD),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode('kore-session-v1:' + value)));
}
function equal(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function authenticated(req, env) {
  if (!configured(env)) return false;
  const token = (req.headers.get('Cookie') || '')
    .split(/;\s*/)
    .find((x) => x.startsWith(cookieName + '='))
    ?.slice(cookieName.length + 1);
  if (!token || !/^\d{10,12}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(token)) return false;
  const [exp, nonce, sig] = token.split('.');
  const now = Math.floor(Date.now() / 1000);
  return Number(exp) > now && Number(exp) <= now + ttl && equal(sig, await sign(exp + '.' + nonce, env));
}
const security = {
  'Cache-Control': 'no-store, private',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; connect-src 'self'; img-src 'self' https: blob:; style-src 'self' 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
};
const html = (title, body, status = 200, head = '') =>
  new Response(
    '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>' +
      escape(title) +
      ' | KORE. (코어)</title><style> *{box-sizing:border-box}body{margin:0;font:15px/1.65 system-ui,"Noto Sans KR",sans-serif;color:#202632;background:#fff;word-break:keep-all}header{border-bottom:1px solid #e5e7eb;padding:18px max(20px,calc((100% - 800px)/2));display:flex;align-items:center;justify-content:space-between;gap:12px}main{max-width:840px;margin:42px auto;padding:0 20px 50px}h1{font-size:29px;line-height:1.35;letter-spacing:-.045em;margin:0 0 22px}h2{font-size:19px}a{color:inherit;text-decoration:none}a:hover{text-decoration:underline}label{display:block;font-weight:600;margin:16px 0 6px}input,textarea,select{width:100%;padding:10px 12px;border:1px solid #cbd5e1;border-radius:5px;font:inherit;background:#fff;color:#202632}textarea{resize:vertical}textarea[name=body]{min-height:340px;font:14px/1.7 ui-monospace,monospace}button,.button{display:inline-block;background:#202632;color:#fff;border:0;padding:10px 18px;border-radius:5px;font:inherit;font-weight:600;cursor:pointer}button.secondary,.secondary{background:#e9edf2;color:#202632}small,.muted{color:#64748b} .error{color:#a21b25} .actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:20px} .login{max-width:410px;margin:60px auto} .entry{border-bottom:1px solid #e5e7eb;padding:12px 0;display:flex;justify-content:space-between;gap:16px} @media(max-width:600px){main{margin-top:24px}h1{font-size:25px}} .editor-tools{display:flex;flex-wrap:wrap;gap:5px;padding:8px;border:1px solid #cbd5e1;border-bottom:0;border-radius:5px 5px 0 0;background:#f8fafc}.editor-tools button{padding:5px 10px;background:#e9edf2;color:#202632;font-size:13px}.editor-preview{border:1px solid #cbd5e1;padding:20px;margin-top:12px;min-height:160px;overflow-wrap:anywhere}.editor-preview img{max-width:100%;height:auto}.editor-preview pre{white-space:pre-wrap}.editor-preview table{border-collapse:collapse}.editor-preview td,.editor-preview th{border:1px solid #cbd5e1;padding:6px}details{margin-top:20px;border:1px solid #e2e8f0;border-radius:6px;padding:12px}summary{cursor:pointer;font-weight:600}</style>' +
      head +
      '</head><body><header><a href="/"><strong>KORE. (코어)</strong></a><a href="/">블로그로 돌아가기</a></header><main>' +
      body +
      '</main></body></html>',
    { status, headers: { ...security, 'Content-Type': 'text/html; charset=utf-8' } }
  );
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { ...security, 'Content-Type': 'application/json' } });
const redirect = (location, extra = {}) =>
  new Response(null, { status: 303, headers: { ...security, Location: location, ...extra } });
const cookie = (value, maxAge) =>
  cookieName + '=' + value + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + maxAge;
const sameOrigin = (req) => {
  const expected = new URL(req.url).origin;
  const origin = req.headers.get('Origin');
  const site = req.headers.get('Sec-Fetch-Site');
  if (site && site !== 'same-origin') return false;
  if (origin && origin !== 'null') return origin === expected;
  return site === 'same-origin';
};
const gh = async (env, path, options = {}) =>
  fetch('https://api.github.com/repos/' + repo + '/contents/' + path, {
    ...options,
    headers: {
      Authorization: 'Bearer ' + env.GITHUB_TOKEN,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'KORE-Admin',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
async function githubWriteError(res) {
  let message = '';
  try {
    const data = await res.json();
    message = typeof data.message === 'string' ? data.message.toLowerCase() : '';
  } catch {
    /* Optional operation failed; continue with the remaining workflow. */
  }
  const code = ' (GitHub HTTP ' + res.status + ')';
  if (res.status === 401) return 'GitHub 토큰 인증에 실패했습니다. 유효한 토큰을 런타임에 등록하세요.' + code;
  if (res.status === 429 || res.headers.get('x-ratelimit-remaining') === '0' || message.includes('rate limit'))
    return 'GitHub 요청 한도에 도달했습니다. 작성 내용은 유지됩니다.' + code;
  if (message.includes('protected branch') || message.includes('repository rule') || message.includes('ruleset'))
    return 'main 브랜치의 보호 규칙이 직접 저장을 차단했습니다.' + code;
  if (res.status === 403 || res.status === 404)
    return (
      'GitHub 저장소 쓰기 권한을 확인하세요. 토큰의 Resource owner: dante785, Repository: KORE, Contents: Read and write 설정이 필요합니다.' +
      code
    );
  if (res.status === 409 || message.includes('sha does not match'))
    return '다른 변경과 충돌했습니다. 임시저장 후 글 목록에서 최신 글을 다시 여세요.' + code;
  if (res.status === 422) {
    if (message.includes('email') || message.includes('committer') || message.includes('author'))
      return 'GitHub 커밋 작성자 정보 검증에 실패했습니다.' + code;
    return 'GitHub 저장 요청의 유효성 검증에 실패했습니다. 중복 요청 또는 브랜치 상태를 확인하세요.' + code;
  }
  return 'GitHub 저장 요청이 실패했습니다.' + code;
}
const slugOk = (s) => typeof s === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) && s.length <= 100;
const postPath = (slug) => 'src/data/post/' + slug + '.md';
const login = (error = '', status = 200) =>
  html(
    '로그인',
    '<section class="login"><h1>관리자 로그인</h1><p class="muted">KORE. (코어) 게시글 관리</p>' +
      (error ? '<p class="error">' + escape(error) + '</p>' : '') +
      '<form method="post" action="/admin/login"><label for="password">비밀번호</label><input id="password" name="password" type="password" autocomplete="current-password" required maxlength="256"><div class="actions"><button type="submit">로그인</button></div></form></section>',
    status
  );
const toolbar =
  '<div class="actions"><a class="button" href="/admin/new">새 글 작성</a><a class="button secondary" href="/admin">게시글 관리</a><a class="button secondary" href="/admin/comments">댓글 관리</a><a class="button secondary" href="/admin/settings">사이트 설정</a><form method="post" action="/admin/logout"><button class="secondary">로그아웃</button></form></div>';
const editor = (error = '', d = {}, status = 200) =>
  html(d.sha ? '글 수정' : '글쓰기', editorPage(d, error), status, composeHead);
const readFile = async (env, slug) => {
  const res = await gh(env, postPath(slug) + '?ref=main');
  if (!res.ok) return { status: res.status };
  const file = await res.json();
  const raw = new TextDecoder().decode(Uint8Array.from(atob(file.content.replace(/\s/g, '')), (x) => x.charCodeAt(0)));
  return { status: 200, sha: file.sha, parsed: parsePost(raw) };
};
async function handle(req, env) {
  const url = new URL(req.url),
    path = url.pathname.replace(/\/+$/, '') || '/';
  if (path === '/api/comments') return publicComments(req, env, sameOrigin);
  if (path === '/api/admin/session') return json({ admin: await authenticated(req, env) });
  if (!path.startsWith('/admin') || !(path === '/admin' || path.startsWith('/admin/')))
    return localizedAsset(req, env.ASSETS);
  if (req.method === 'POST' && !sameOrigin(req)) return html('접근 거부', '<h1>잘못된 요청입니다.</h1>', 403);
  if (!configured(env)) {
    const issues = [];
    if (typeof env.ADMIN_PASSWORD !== 'string' || !env.ADMIN_PASSWORD)
      issues.push('ADMIN_PASSWORD: 런타임 Secret이 전달되지 않았습니다.');
    else if (env.ADMIN_PASSWORD.length < 24) issues.push('ADMIN_PASSWORD: 비밀번호가 24자 미만입니다.');
    if (typeof env.GITHUB_TOKEN !== 'string' || !env.GITHUB_TOKEN.trim())
      issues.push('GITHUB_TOKEN: 런타임 Secret이 전달되지 않았습니다.');
    return html(
      '관리자 설정',
      '<h1>관리자 설정 확인</h1><p>다음 항목을 Cloudflare Worker의 Runtime variables and secrets에서 수정하세요.</p><ul>' +
        issues.map((issue) => '<li>' + escape(issue) + '</li>').join('') +
        "</ul><p class='muted'>보안상 실제 Secret 값은 표시하지 않습니다.</p><small>진단 버전: 2</small>",
      503
    );
  }
  if (path === '/admin/login' && req.method === 'POST') {
    if (env.LOGIN_LIMIT) {
      const limited = await env.LOGIN_LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') || 'unknown' });
      if (!limited.success) return login('로그인 시도 횟수를 초과했습니다.', 429);
    }
    const form = await req.formData(),
      pw = String(form.get('password') || '');
    if (pw.length > 256) return login('비밀번호를 확인하세요.', 401);
    const digest = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
    if (!equal(await digest(pw), await digest(env.ADMIN_PASSWORD))) return login('비밀번호를 확인하세요.', 401);
    const value = Math.floor(Date.now() / 1000 + ttl) + '.' + hex(crypto.getRandomValues(new Uint8Array(16)));
    return redirect('/admin', { 'Set-Cookie': cookie(value + '.' + (await sign(value, env)), ttl) });
  }
  if (!(await authenticated(req, env)))
    return req.method === 'GET' ? login() : html('로그인 필요', '<h1>관리자 로그인이 필요합니다.</h1>', 401);
  if (path === '/admin/logout' && req.method === 'POST') return redirect('/admin', { 'Set-Cookie': cookie('', 0) });
  if (path === '/admin/comments' || path === '/admin/comments/delete')
    return adminComments(req, env, { html, escape, redirect, toolbar });
  if (path === '/admin/settings') return siteSettings(req, env, { gh, html, escape, base64, enc, githubWriteError });
  if (path === '/admin' && req.method === 'GET') {
    const res = await gh(env, 'src/data/post?ref=main');
    if (!res.ok)
      return html(
        '게시글 관리',
        '<h1>게시글 관리</h1>' +
          toolbar +
          "<p class='error'>GitHub 글 목록을 불러오지 못했습니다. 토큰 권한을 확인하세요.</p>",
        502
      );
    const files = (await res.json()).filter(
      (f) => f.type === 'file' && f.name.endsWith('.md') && slugOk(f.name.slice(0, -3))
    );
    const posts = [];
    for (let i = 0; i < files.length; i += 10) {
      posts.push(
        ...(await Promise.all(
          files.slice(i, i + 10).map(async (f) => {
            const slug = f.name.slice(0, -3);
            try {
              const result = await readFile(env, slug);
              if (result.status !== 200) return { slug, title: slug, error: true };
              const m = result.parsed.meta;
              return {
                slug,
                title: m.title || slug,
                draft: m.draft === true,
                category: m.category || '',
                tags: Array.isArray(m.tags) ? m.tags.join(' ') : '',
                excerpt: m.excerpt || '',
                featuredSlot: [1, 2, 3, 4, 5].includes(m.featuredSlot) ? m.featuredSlot : null,
                date: m.publishDate ? new Date(m.publishDate).toISOString().slice(0, 10) : '',
              };
            } catch {
              return { slug, title: slug, error: true };
            }
          })
        ))
      );
    }
    posts.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    const filter = url.searchParams.get('view');
    const query = (url.searchParams.get('q') || '').trim().slice(0, 150);
    const tokens = query.normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
    const byStatus =
      filter === 'draft'
        ? posts.filter((p) => p.draft && !p.error)
        : filter === 'published'
          ? posts.filter((p) => !p.draft && !p.error)
          : posts;
    const visible = byStatus.filter((p) => {
      const hay = [p.title, p.slug, p.category, p.tags, p.excerpt]
        .filter(Boolean)
        .join(' ')
        .normalize('NFKC')
        .toLowerCase();
      return tokens.every((t) => hay.includes(t));
    });
    const tab = (value, label, count) =>
      '<a href="/admin' +
      (value || query
        ? '?' +
          escape(new URLSearchParams({ ...(value ? { view: value } : {}), ...(query ? { q: query } : {}) }).toString())
        : '') +
      '" ' +
      ((filter || '') === (value || '')
        ? 'aria-current="page" style="font-weight:700;color:#087f75;border-bottom:2px solid #087f75"'
        : 'style="color:#64748b"') +
      '>' +
      label +
      ' ' +
      count +
      '</a>';
    return html(
      '게시글 관리',
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><h1 style="margin:0">게시글 관리</h1><a class="button" href="/admin/new" style="background:#087f75">글쓰기</a></div><div class="actions"><a class="button secondary" href="/admin/comments">댓글 관리</a><a class="button secondary" href="/admin/settings">사이트 설정</a><a class="button secondary" href="/">블로그 보기</a><form method="post" action="/admin/logout"><button class="secondary">로그아웃</button></form></div><nav aria-label="게시글 상태" style="display:flex;gap:22px;margin:24px 0 18px;border-bottom:1px solid #e5e7eb;padding-bottom:10px">' +
        tab('', '전체', posts.length) +
        tab('published', '발행', posts.filter((p) => !p.draft && !p.error).length) +
        tab('draft', '임시저장', posts.filter((p) => p.draft && !p.error).length) +
        '</nav><form action="/admin" method="get" role="search" style="display:flex;align-items:center;gap:8px;margin:0 0 24px">' +
        (filter === 'draft' || filter === 'published'
          ? '<input type="hidden" name="view" value="' + escape(filter) + '">'
          : '') +
        '<input type="search" name="q" aria-label="게시글 검색" placeholder="제목, 카테고리, 태그 검색" maxlength="150" value="' +
        escape(query) +
        '" style="flex:1;min-width:0;margin:0"><button type="submit" class="secondary">검색</button>' +
        (query
          ? '<a href="/admin' +
            (filter === 'draft' || filter === 'published' ? '?view=' + escape(filter) : '') +
            '" class="muted">초기화</a>'
          : '') +
        '</form><h2>내 글' +
        (query ? ' (' + visible.length + '개)' : '') +
        '</h2>' +
        (!visible.length
          ? '<p class="muted">' + (query ? '검색 결과가 없습니다.' : '해당 상태의 글이 없습니다.') + '</p>'
          : '') +
        visible
          .map(
            (p) =>
              '<div class="entry"><div><a href="/admin/edit?slug=' +
              encodeURIComponent(p.slug) +
              '" style="font-weight:600">' +
              escape(p.title) +
              '</a><p style="font-size:13px;margin:4px 0" class="muted">' +
              escape(
                [
                  p.error ? '읽기 실패' : p.draft ? '초안' : '발행',
                  p.category,
                  p.featuredSlot ? '홈 고정 ' + p.featuredSlot + '번' : '',
                  p.date,
                ]
                  .filter(Boolean)
                  .join(' / ')
              ) +
              '</p></div><div style="display:flex;align-items:center;gap:14px">' +
              (!p.draft && !p.error ? '<a href="/articles/' + escape(p.slug) + '">보기</a>' : '') +
              '<a href="/admin/edit?slug=' +
              encodeURIComponent(p.slug) +
              '">수정</a><a href="/admin/delete?slug=' +
              encodeURIComponent(p.slug) +
              '" style="color:#b42318" aria-label="' +
              escape(p.title) +
              ' 삭제">삭제</a></div></div>'
          )
          .join('')
    );
  }
  if (path === '/admin/delete' && req.method === 'GET') {
    const slug = url.searchParams.get('slug') || '';
    if (!slugOk(slug)) return html('잘못된 URL', '<h1>잘못된 URL입니다.</h1>', 400);
    const f = await readFile(env, slug);
    if (f.status !== 200)
      return html('삭제 실패', "<h1>게시글을 찾지 못했습니다.</h1><a href='/admin'>글 목록</a>", 404);
    return html(
      '게시글 삭제',
      '<h1>게시글을 삭제할까요?</h1><p><strong>' +
        escape(f.parsed.meta.title || slug) +
        '</strong></p><p class="muted">삭제하면 저장소의 현재 게시글 파일이 제거되며, 다음 배포 후 공개 페이지와 목록에서 사라집니다. 첨부 이미지와 Git 기록은 유지됩니다.</p><form method="post" action="/admin/delete"><input type="hidden" name="slug" value="' +
        escape(slug) +
        '"><input type="hidden" name="sha" value="' +
        escape(f.sha) +
        '"><div class="actions"><button type="submit" style="background:#b42318">삭제 확정</button><a class="button secondary" href="/admin">취소</a></div></form>'
    );
  }
  if (path === '/admin/delete' && req.method === 'POST') {
    const f = await req.formData(),
      slug = String(f.get('slug') || ''),
      sha = String(f.get('sha') || '');
    if (!slugOk(slug) || !/^[a-f0-9]{40}$/.test(sha))
      return html('잘못된 요청', '<h1>삭제 요청을 확인하세요.</h1>', 400);
    const current = await readFile(env, slug);
    if (current.status !== 200 || current.sha !== sha)
      return html(
        '삭제 중단',
        "<h1>게시글이 변경되었거나 이미 삭제되었습니다.</h1><a href='/admin'>글 목록으로 돌아가기</a>",
        409
      );
    const res = await gh(env, postPath(slug), {
      method: 'DELETE',
      body: JSON.stringify({ message: 'Delete article: ' + slug, sha, branch: 'main' }),
    });
    if (!res.ok)
      return html(
        '삭제 실패',
        '<h1>삭제하지 못했습니다.</h1><p>' +
          escape(await githubWriteError(res)) +
          "</p><a href='/admin'>글 목록으로 돌아가기</a>",
        502
      );
    return html(
      '삭제 완료',
      "<h1>게시글 삭제 완료</h1><p>저장소에서 삭제했습니다. 공개 사이트에는 다음 배포 후 반영됩니다.</p><a class='button' href='/admin'>글 목록으로 돌아가기</a>"
    );
  }
  if (path === '/admin/upload' && req.method === 'POST') {
    const size = Number(req.headers.get('Content-Length') || 0);
    if (size > 9 * 1024 * 1024) return json({ error: '이미지는 8MB 이하만 업로드할 수 있습니다.' }, 413);
    const f = await req.formData(),
      file = f.get('image');
    if (!file || typeof file.arrayBuffer !== 'function' || file.size < 12 || file.size > 8 * 1024 * 1024)
      return json({ error: '이미지 파일과 크기를 확인하세요.' }, 400);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const prefix = String.fromCharCode(...bytes.slice(0, 12));
    let ext = '';
    if (
      bytes[0] === 0x89 &&
      prefix.slice(1, 4) === 'PNG' &&
      bytes[4] === 13 &&
      bytes[5] === 10 &&
      bytes[6] === 26 &&
      bytes[7] === 10
    )
      ext = 'png';
    else if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) ext = 'jpg';
    else if (prefix.startsWith('RIFF') && prefix.slice(8, 12) === 'WEBP') ext = 'webp';
    else if (prefix.startsWith('GIF87a') || prefix.startsWith('GIF89a')) ext = 'gif';
    if (!ext) return json({ error: 'PNG, JPEG, WebP, GIF만 지원합니다.' }, 400);
    const name = crypto.randomUUID() + '.' + ext;
    const res = await gh(env, 'public/uploads/' + name, {
      method: 'PUT',
      body: JSON.stringify({ message: 'Upload article image', content: base64(bytes), branch: 'main' }),
    });
    if (!res.ok) return json({ error: await githubWriteError(res) }, 502);
    return json({ url: '/uploads/' + name });
  }
  if (path === '/admin/new' && req.method === 'GET')
    return editor('', { publishDate: new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10) });
  if (path === '/admin/edit' && req.method === 'GET') {
    const slug = url.searchParams.get('slug') || '';
    if (!slugOk(slug)) return html('잘못된 URL', '<h1>잘못된 URL입니다.</h1>', 400);
    const f = await readFile(env, slug);
    if (f.status !== 200) return html('글 조회 실패', '<h1>게시글을 찾지 못했습니다.</h1>', 404);
    return editor('', postFields(slug, f.sha, f.parsed));
  }
  if (path === '/admin/save' && req.method === 'POST') {
    const d = readFields(await req.formData());
    const wantsJson = (req.headers.get('Accept') || '').includes('application/json');
    const fail = (message, status = 400, fields = d) =>
      wantsJson ? json({ ok: false, error: message }, status) : editor(message, fields, status);
    const error = validateFields(d);
    if (error) return fail(error);
    let original = {};
    const old = await readFile(env, d.slug);
    if (d.sha) {
      if (!/^[a-f0-9]{40}$/.test(d.sha) || old.status !== 200 || old.sha !== d.sha)
        return fail('글이 다른 곳에서 수정되었습니다. 임시저장 후 글 목록에서 최신 글을 다시 여세요.', 409);
      original = old.parsed.meta;
      if (d.draft && original.draft !== true)
        return fail('이미 발행된 글은 브라우저 임시저장을 이용하세요.', 400, { ...d, draft: false });
    } else if (old.status !== 404)
      return fail(old.status === 200 ? '이미 사용 중인 URL입니다.' : 'GitHub 연결을 확인하세요.', 409);
    const raw = serializePost(d, original);
    const revision = d.draft ? null : new Date(parsePost(raw).meta.updateDate).toISOString();
    const res = await gh(env, postPath(d.slug), {
      method: 'PUT',
      body: JSON.stringify({
        message: (d.draft ? 'Save draft: ' : d.sha ? 'Update article: ' : 'Publish article: ') + d.slug,
        content: base64(enc.encode(raw)),
        branch: 'main',
        ...(d.sha ? { sha: d.sha } : {}),
      }),
    });
    if (!res.ok) return fail(await githubWriteError(res), 502);
    if (wantsJson) {
      const saved = await res.json().catch(() => ({}));
      return json({
        ok: true,
        draft: d.draft,
        slug: d.slug,
        sha: saved.content?.sha || null,
        revision,
        url: d.draft ? null : '/articles/' + d.slug,
        editUrl: '/admin/edit?slug=' + encodeURIComponent(d.slug),
      });
    }
    return html(
      d.draft ? '초안 저장 완료' : '발행 요청 완료',
      '<h1>' +
        (d.draft ? '초안 저장 완료' : '발행 요청 완료') +
        '</h1><p>GitHub에 저장했습니다. ' +
        (d.draft
          ? '사이트의 공개 목록에서 제외됩니다. 공개 저장소에서는 열람될 수 있습니다.'
          : 'Cloudflare 배포가 성공하면 사이트에 표시됩니다.') +
        '</p>' +
        toolbar +
        '<p><a href="/admin/edit?slug=' +
        encodeURIComponent(d.slug) +
        '">계속 수정</a>' +
        (!d.draft ? ' / <a href="/articles/' + escape(d.slug) + '">게시글 보기</a>' : '') +
        '</p>'
    );
  }
  return html('페이지 없음', '<h1>페이지를 찾을 수 없습니다.</h1>', 404);
}
export default {
  async fetch(req, env) {
    try {
      return await handle(req, env);
    } catch {
      return html(
        '오류',
        '<h1>요청 처리 중 오류가 발생했습니다.</h1><p>관리자 설정 및 배포 상태를 확인하세요.</p>',
        500
      );
    }
  },
};
