// Editable, allowlisted YAML scalars; preserve all other config and comments.
const fields = [
  ['site.name', '사이트 이름', 60, true, '기본 정보'],
  ['site.homeEyebrow', '홈페이지 상단 문구', 100, false, '기본 정보'],
  ['site.homeHeadlineFirst', '홈페이지 제목 첫째 줄', 150, true, '기본 정보'],
  ['site.homeHeadlineSecond', '홈페이지 제목 둘째 줄', 150, false, '기본 정보'],
  ['site.homeIntro', '홈페이지 소개 문구', 500, false, '기본 정보'],
  ['metadata.title.default', '홈페이지 메타 타이틀 / 기본 타이틀', 200, true, '검색엔진 최적화'],
  ['metadata.title.template', '메타 타이틀 템플릿 (%s = 페이지 제목)', 200, true, '검색엔진 최적화'],
  ['metadata.description', '기본 메타 디스크립션', 500, true, '검색엔진 최적화'],
  ['metadata.robots.index', '공개 페이지 검색엔진 색인 허용', 0, false, '검색엔진 최적화'],
  ['site.googleSiteVerificationId', 'Google Search Console HTML 태그 인증값', 200, false, '검색 및 분석 도구'],
  ['site.bingSiteVerificationId', 'Bing Webmaster Tools 인증값', 200, false, '검색 및 분석 도구'],
  ['analytics.vendors.googleAnalytics.id', 'GA4 측정 ID (G-XXXXXXXXXX)', 40, false, '검색 및 분석 도구'],
];
const configPath = 'src/config.yaml';
function locate(raw) {
  const lines = raw.split('\n'),
    positions = new Map(),
    stack = [];
  lines.forEach((line, i) => {
    const m = /^( *)([A-Za-z][A-Za-z0-9]*):(?:[ \t]*(.*))?$/.exec(line);
    if (!m) return;
    const depth = m[1].length;
    while (stack.length && stack.at(-1).depth >= depth) stack.pop();
    const key = [...stack.map((s) => s.key), m[2]].join('.');
    if (positions.has(key)) throw Error('Duplicate config key');
    positions.set(key, { i, prefix: m[1] + m[2] + ': ', value: m[3] || '' });
    if (!m[3] || m[3].startsWith('#')) stack.push({ depth, key: m[2] });
  });
  return { lines, positions };
}
function scalar(value) {
  const v = value.trim();
  if (v.startsWith('"')) return JSON.parse(v);
  if (v.startsWith("'") && v.endsWith("'")) return v.slice(1, -1).replace(/''/g, "'");
  const plain = v.replace(/\s+#.*$/, '').trim();
  if (plain === 'true' || plain === 'false') return plain === 'true';
  if (plain === 'null' || plain === '~' || plain === '') return '';
  return plain;
}
function getValues(raw) {
  const { positions } = locate(raw),
    values = {};
  for (const [key] of fields) {
    const entry = positions.get(key);
    if (!entry) throw Error('Missing config field ' + key);
    values[key] = scalar(entry.value);
  }
  return values;
}
function patch(raw, values) {
  const { lines, positions } = locate(raw);
  const all = { ...values, 'metadata.openGraph.siteName': values['site.name'] };
  for (const [key, value] of Object.entries(all)) {
    const entry = positions.get(key);
    if (!entry) throw Error('Missing config field ' + key);
    const encoded = key === 'analytics.vendors.googleAnalytics.id' && !value ? 'null' : JSON.stringify(value);
    lines[entry.i] = entry.prefix + encoded;
  }
  return lines.join('\n');
}
export async function siteSettings(req, env, { gh, html, escape, base64, enc, githubWriteError }) {
  const nav =
    '<div class="actions"><a class="button secondary" href="/admin">게시글 관리</a><a class="button secondary" href="/">사이트 보기</a></div>';
  const render = (values, sha, error = '', status = 200, saved = false) => {
    let group = '',
      out = '';
    for (const [key, label, max, required, section] of fields) {
      if (group !== section) {
        if (group) out += '</fieldset>';
        group = section;
        out +=
          '<fieldset style="margin:22px 0;padding:18px;border:1px solid #e2e8f0;border-radius:8px"><legend style="font-weight:700">' +
          escape(section) +
          '</legend>';
      }
      const v = values[key];
      if (!max)
        out +=
          '<label for="' +
          key +
          '">' +
          escape(label) +
          '</label><select id="' +
          key +
          '" name="' +
          key +
          '"><option value="true"' +
          (v === true ? ' selected' : '') +
          '>허용 (index, follow)</option><option value="false"' +
          (v === false ? ' selected' : '') +
          '>제외 (noindex)</option></select><p class="muted">관리자, 내부 검색, 404 페이지와 게시글별 색인 제외 설정은 별도로 유지됩니다.</p>';
      else if (max === 500)
        out +=
          '<label for="' +
          key +
          '">' +
          escape(label) +
          '</label><textarea id="' +
          key +
          '" name="' +
          key +
          '" rows="3" maxlength="' +
          max +
          '"' +
          (required ? ' required' : '') +
          '>' +
          escape(v) +
          '</textarea>';
      else
        out +=
          '<label for="' +
          key +
          '">' +
          escape(label) +
          '</label><input id="' +
          key +
          '" name="' +
          key +
          '" maxlength="' +
          max +
          '" value="' +
          escape(v) +
          '"' +
          (required ? ' required' : '') +
          '>';
    }
    if (group) out += '</fieldset>';
    return html(
      '사이트 설정',
      '<h1>사이트 설정</h1>' +
        nav +
        '<p class="muted">저장하면 GitHub에 반영되며 Cloudflare 배포 성공 후 공개 사이트에 적용됩니다. 인증값을 변경하면 기존 소유권 확인에 영향을 줄 수 있습니다.</p>' +
        (error ? '<p class="error" role="alert">' + escape(error) + '</p>' : '') +
        (saved
          ? '<p role="status" style="color:#087f75;font-weight:600">설정이 저장되었습니다. 실서버 반영은 배포 완료 후 확인하세요.</p>'
          : '') +
        '<form method="post" action="/admin/settings"><input type="hidden" name="sha" value="' +
        escape(sha) +
        '">' +
        out +
        '<div class="actions"><button type="submit">변경 사항 저장</button><a class="button secondary" href="/admin">취소</a></div></form>',
      status
    );
  };
  const result = await gh(env, configPath + '?ref=main');
  if (!result.ok)
    return html(
      '사이트 설정',
      '<h1>사이트 설정</h1>' + nav + '<p class="error">설정을 불러오지 못했습니다. GitHub 연결을 확인하세요.</p>',
      502
    );
  const file = await result.json();
  const raw = new TextDecoder().decode(Uint8Array.from(atob(file.content.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
  const current = getValues(raw);
  if (req.method === 'GET')
    return render(current, file.sha, '', 200, new URL(req.url).searchParams.get('saved') === '1');
  if (req.method !== 'POST') return html('잘못된 요청', '<h1>허용되지 않는 요청입니다.</h1>', 405);
  const form = await req.formData(),
    values = {};
  for (const [key] of fields) {
    const v = form.get(key);
    if (typeof v !== 'string') return render(current, file.sha, '누락된 설정이 있습니다.', 400);
    values[key] = key === 'metadata.robots.index' ? v === 'true' : v.trim();
  }
  if (form.get('sha') !== file.sha)
    return render(
      values,
      String(form.get('sha') || ''),
      '다른 곳에서 설정이 변경되었습니다. 입력값을 복사한 뒤 페이지를 다시 열어 최신 설정에 적용하세요.',
      409
    );
  if (!['true', 'false'].includes(form.get('metadata.robots.index')))
    return render(current, file.sha, '색인 설정을 확인하세요.', 400);
  for (const [key, label, max, required] of fields) {
    const v = values[key];
    // eslint-disable-next-line no-control-regex -- Reject unsafe control characters in user input.
    if (max && ((required && !v) || v.length > max || /[\u0000-\u001f\u007f]/.test(v)))
      return render(values, file.sha, label + ' 입력값을 확인하세요. 줄바꿈은 지원하지 않습니다.', 400);
  }
  if (!values['metadata.title.template'].includes('%s'))
    return render(values, file.sha, '타이틀 템플릿에는 %s가 필요합니다.', 400);
  for (const key of ['site.googleSiteVerificationId', 'site.bingSiteVerificationId']) {
    if (values[key] && !/^[A-Za-z0-9_-]+$/.test(values[key]))
      return render(values, file.sha, 'HTML 태그 전체가 아닌 인증값만 입력하세요.', 400);
  }
  const ga = values['analytics.vendors.googleAnalytics.id'];
  if (ga && !/^G-[A-Z0-9]+$/.test(ga)) return render(values, file.sha, 'GA4 측정 ID 형식을 확인하세요.', 400);
  const next = patch(raw, values);
  if (next === raw) return render(current, file.sha, '', 200, true);
  const res = await gh(env, configPath, {
    method: 'PUT',
    body: JSON.stringify({
      message: 'Update site settings',
      content: base64(enc.encode(next)),
      sha: file.sha,
      branch: 'main',
    }),
  });
  if (!res.ok) return render(values, file.sha, await githubWriteError(res), 502);
  return new Response(null, {
    status: 303,
    headers: {
      Location: '/admin/settings?saved=1',
      'Cache-Control': 'no-store, private',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}
