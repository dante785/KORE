import { load, dump } from 'js-yaml';

const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
const today = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
const object = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});
export function parsePost(raw) {
  const match = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(raw);
  if (!match) throw new Error('Invalid article frontmatter');
  const meta = object(load(match[1]));
  return { meta, body: raw.slice(match[0].length).replace(/^\r?\n/, '') };
}
function dateValue(v) {
  if (!v) return '';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '' : new Date(d.getTime() + 9 * 3600000).toISOString().slice(0, 10);
}
export function postFields(slug, sha, parsed) {
  const m = parsed.meta,
    md = object(m.metadata);
  return {
    slug,
    sha,
    title: m.title,
    excerpt: m.excerpt,
    category: m.category,
    tags: Array.isArray(m.tags) ? m.tags.join(', ') : '',
    publishDate: dateValue(m.publishDate) || today(),
    image: m.image,
    imageAlt: m.imageAlt,
    body: parsed.body,
    seoTitle: md.title,
    seoDescription: md.description,
    canonical: md.canonical,
    ogImage: md.openGraph?.images?.[0]?.url,
    noindex: md.robots?.index === false ? '1' : '',
    draft: m.draft === true,
    featuredSlot: m.featuredSlot ? String(m.featuredSlot) : '',
  };
}
export function readFields(form) {
  const d = {};
  for (const key of [
    'slug',
    'sha',
    'title',
    'excerpt',
    'category',
    'tags',
    'publishDate',
    'image',
    'imageAlt',
    'seoTitle',
    'seoDescription',
    'canonical',
    'ogImage',
    'noindex',
    'intent',
    'featuredSlot',
  ])
    d[key] = String(form.get(key) || '').trim();
  d.body = String(form.get('body') || '');
  d.draft = d.intent === 'draft';
  return d;
}
const slugOk = (s) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) && s.length <= 100;
const dateOk = (s) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
const https = (s) => {
  try {
    return new URL(s).protocol === 'https:';
  } catch {
    return false;
  }
};
const media = (s) => /^\/uploads\/[a-zA-Z0-9_-]+\.(png|jpe?g|webp|gif)$/.test(s) || https(s);
export function validateFields(d) {
  if (d.featuredSlot && !['1', '2', '3', '4', '5'].includes(d.featuredSlot)) return '홈페이지 고정 위치를 확인하세요.';
  if (!slugOk(d.slug)) return 'URL은 영문 소문자, 숫자, 하이픈으로 입력하세요.';
  if (!d.title || d.title.length > 200) return '제목을 200자 이내로 입력하세요.';
  if (!dateOk(d.publishDate)) return '발행일을 확인하세요.';
  if (d.category && !['Insights', 'Tips', 'Industry News', 'Journal'].includes(d.category))
    return '카테고리를 확인하세요.';
  if (!d.draft && (!d.excerpt || !d.category || !d.body.trim()))
    return '발행하려면 소개문, 카테고리, 본문을 입력하세요.';
  for (const [key, max] of Object.entries({
    excerpt: 500,
    category: 80,
    tags: 500,
    image: 500,
    imageAlt: 300,
    body: 150000,
    seoTitle: 200,
    seoDescription: 500,
    canonical: 500,
    ogImage: 500,
  }))
    if (d[key].length > max) return '입력 글자 수를 확인하세요: ' + key;
  if (d.canonical && !https(d.canonical)) return 'Canonical은 HTTPS 주소로 입력하세요.';
  if ((d.image && !media(d.image)) || (d.ogImage && !media(d.ogImage))) return '이미지 URL을 확인하세요.';
  return '';
}
export function serializePost(d, original = {}) {
  const m = {
    ...original,
    title: d.title,
    draft: d.draft,
    excerpt: d.excerpt,
    category: d.category,
    tags: d.tags
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  };
  if (d.featuredSlot) m.featuredSlot = Number(d.featuredSlot);
  else delete m.featuredSlot;
  if (!m.author) m.author = 'Choi Korea';
  if (!m.publishDate || dateValue(m.publishDate) !== d.publishDate) m.publishDate = d.publishDate + 'T00:00:00+09:00';
  if (!d.draft)
    m.updateDate = new Date(
      Math.max(
        Date.now(),
        new Date(m.publishDate).getTime(),
        Number.isFinite(Date.parse(original.updateDate)) ? Date.parse(original.updateDate) + 1 : 0
      )
    ).toISOString();
  if (d.image) {
    m.image = d.image;
    m.imageAlt = d.imageAlt;
  } else {
    delete m.image;
    delete m.imageAlt;
  }
  const md = { ...object(m.metadata) };
  for (const [key, val] of [
    ['title', d.seoTitle],
    ['description', d.seoDescription],
    ['canonical', d.canonical],
  ]) {
    if (val) md[key] = val;
    else delete md[key];
  }
  if (d.ogImage)
    md.openGraph = {
      ...object(md.openGraph),
      images: [{ ...object(md.openGraph?.images?.[0]), url: d.ogImage }, ...(md.openGraph?.images || []).slice(1)],
    };
  else if (md.openGraph) {
    md.openGraph = { ...md.openGraph };
    delete md.openGraph.images;
  }
  if (d.noindex === '1') md.robots = { ...object(md.robots), index: false };
  else if (md.robots) {
    md.robots = { ...md.robots };
    delete md.robots.index;
  }
  if (Object.keys(md).length) m.metadata = md;
  return '---\n' + dump(m, { noRefs: true, lineWidth: -1 }) + '---\n\n' + d.body.replace(/\s*$/, '') + '\n';
}
export function editorPage(d = {}, error = '') {
  const edit = Boolean(d.sha);
  const field = (name, label, attrs = '') =>
    '<label for="' +
    name +
    '">' +
    label +
    '</label><input id="' +
    name +
    '" name="' +
    name +
    '" value="' +
    esc(d[name] || '') +
    '" ' +
    attrs +
    '>';
  const tool = (cmd, icon, label) =>
    '<button type="button" class="insert-tool" data-cmd="' +
    cmd +
    '"><span aria-hidden="true">' +
    icon +
    '</span><small>' +
    label +
    '</small></button>';
  const sections = ['Insights', 'Tips', 'Industry News', 'Journal'];
  const currentSection = sections.includes(d.category) ? d.category : d.category ? 'Insights' : '';
  const categoryControls =
    '<fieldset><legend>카테고리</legend>' +
    sections
      .map(
        (section) =>
          '<label class="choice"><input type="radio" name="category" value="' +
          section +
          '" ' +
          (currentSection === section ? 'checked' : '') +
          '> ' +
          section +
          '</label>'
      )
      .join('') +
    '</fieldset>';

  return (
    '<div class="compose"><form method="post" action="/admin/save" id="kore-compose" data-published="' +
    (edit && !d.draft ? 'true' : 'false') +
    '">' +
    (edit ? '<input type="hidden" name="sha" value="' + esc(d.sha) + '">' : '') +
    '<input type="hidden" name="intent" value="publish"><div class="compose-top"><div class="brand"><a href="/admin">KORE<span>.</span> (코어)</a><span class="sep"></span><span>' +
    (edit ? '글 수정' : '글쓰기') +
    '</span></div><div class="top-actions"><span id="editor-status" role="status"></span><a class="quiet" href="/admin">글 목록</a><button type="button" class="quiet" data-cmd="restore">불러오기</button><button type="button" class="quiet" data-cmd="serverdraft">임시저장</button><button type="button" class="publish" data-cmd="settings">발행</button></div></div><div class="compose-tools" aria-label="편집 도구">' +
    tool('image', '▧', '사진') +
    tool('quote', '❝', '인용구') +
    tool('rule', '━', '구분선') +
    tool('link', '↗', '링크') +
    tool('code', '&lt;/&gt;', '소스코드') +
    tool('table', '▦', '표') +
    tool('preview', '◫', '미리보기') +
    '</div><div class="format-tools" role="toolbar" aria-label="텍스트 서식"><select id="paragraph-style" aria-label="문단 스타일"><option value="p">본문</option><option value="h2">제목 1 (H2)</option><option value="h3">제목 2 (H3)</option><option value="h4">제목 3 (H4)</option></select><select id="font-family" aria-label="글꼴" title="글꼴 선택"><option value="">글꼴</option><option value="Noto Sans KR">Noto Sans KR</option><option value="Malgun Gothic">맑은 고딕</option><option value="Noto Serif KR">명조</option><option value="Arial">Arial</option><option value="Georgia">Georgia</option><option value="monospace">고정폭</option></select><select id="font-size" aria-label="글자 크기" title="글자 크기 8–128px"><option value="">크기</option><option value="8">8 px</option><option value="9">9 px</option><option value="10">10 px</option><option value="11">11 px</option><option value="12">12 px</option><option value="13">13 px</option><option value="14">14 px</option><option value="15">15 px</option><option value="16" selected>16 px</option><option value="17">17 px</option><option value="18">18 px</option><option value="19">19 px</option><option value="20">20 px</option><option value="21">21 px</option><option value="22">22 px</option><option value="23">23 px</option><option value="24">24 px</option><option value="25">25 px</option><option value="26">26 px</option><option value="27">27 px</option><option value="28">28 px</option><option value="29">29 px</option><option value="30">30 px</option><option value="31">31 px</option><option value="32">32 px</option><option value="33">33 px</option><option value="34">34 px</option><option value="35">35 px</option><option value="36">36 px</option><option value="37">37 px</option><option value="38">38 px</option><option value="39">39 px</option><option value="40">40 px</option><option value="41">41 px</option><option value="42">42 px</option><option value="43">43 px</option><option value="44">44 px</option><option value="45">45 px</option><option value="46">46 px</option><option value="47">47 px</option><option value="48">48 px</option><option value="49">49 px</option><option value="50">50 px</option><option value="51">51 px</option><option value="52">52 px</option><option value="53">53 px</option><option value="54">54 px</option><option value="55">55 px</option><option value="56">56 px</option><option value="57">57 px</option><option value="58">58 px</option><option value="59">59 px</option><option value="60">60 px</option><option value="61">61 px</option><option value="62">62 px</option><option value="63">63 px</option><option value="64">64 px</option><option value="65">65 px</option><option value="66">66 px</option><option value="67">67 px</option><option value="68">68 px</option><option value="69">69 px</option><option value="70">70 px</option><option value="71">71 px</option><option value="72">72 px</option><option value="73">73 px</option><option value="74">74 px</option><option value="75">75 px</option><option value="76">76 px</option><option value="77">77 px</option><option value="78">78 px</option><option value="79">79 px</option><option value="80">80 px</option><option value="81">81 px</option><option value="82">82 px</option><option value="83">83 px</option><option value="84">84 px</option><option value="85">85 px</option><option value="86">86 px</option><option value="87">87 px</option><option value="88">88 px</option><option value="89">89 px</option><option value="90">90 px</option><option value="91">91 px</option><option value="92">92 px</option><option value="93">93 px</option><option value="94">94 px</option><option value="95">95 px</option><option value="96">96 px</option><option value="97">97 px</option><option value="98">98 px</option><option value="99">99 px</option><option value="100">100 px</option><option value="101">101 px</option><option value="102">102 px</option><option value="103">103 px</option><option value="104">104 px</option><option value="105">105 px</option><option value="106">106 px</option><option value="107">107 px</option><option value="108">108 px</option><option value="109">109 px</option><option value="110">110 px</option><option value="111">111 px</option><option value="112">112 px</option><option value="113">113 px</option><option value="114">114 px</option><option value="115">115 px</option><option value="116">116 px</option><option value="117">117 px</option><option value="118">118 px</option><option value="119">119 px</option><option value="120">120 px</option><option value="121">121 px</option><option value="122">122 px</option><option value="123">123 px</option><option value="124">124 px</option><option value="125">125 px</option><option value="126">126 px</option><option value="127">127 px</option><option value="128">128 px</option></select><span class="tool-sep"></span><button type="button" class="align-tool" data-cmd="justifyLeft" title="왼쪽 정렬" aria-label="왼쪽 정렬" aria-pressed="false"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 4H18 M2 8H12 M2 12H18 M2 16H12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button><button type="button" class="align-tool" data-cmd="justifyCenter" title="가운데 정렬" aria-label="가운데 정렬" aria-pressed="false"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 4H18 M5 8H15 M2 12H18 M5 16H15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button><button type="button" class="align-tool" data-cmd="justifyRight" title="오른쪽 정렬" aria-label="오른쪽 정렬" aria-pressed="false"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 4H18 M8 8H18 M2 12H18 M8 16H18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button><button type="button" class="align-tool" data-cmd="justifyFull" title="양쪽 정렬" aria-label="양쪽 정렬" aria-pressed="false"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 4H18 M2 8H18 M2 12H18 M2 16H18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button><span class="tool-sep"></span><button type="button" data-cmd="bold" title="굵게"><b>B</b></button><button type="button" data-cmd="italic" title="기울임"><i>I</i></button><button type="button" data-cmd="strikeThrough" title="취소선"><s>S</s></button><span class="tool-sep"></span><button type="button" data-cmd="insertUnorderedList" title="글머리 기호">☷</button><button type="button" data-cmd="insertOrderedList" title="번호 목록">1.</button><button type="button" data-cmd="inlinecode" title="인라인 코드">&lt;&gt;</button><span class="tool-sep"></span><button type="button" data-cmd="undo" title="실행 취소">↶</button><button type="button" data-cmd="redo" title="다시 실행">↷</button><button type="button" data-cmd="removeFormat" title="서식 제거">Tx</button></div><div class="compose-work"><div class="compose-paper"><div class="compose-meta">KORE / ' +
    (edit ? 'EDIT' : 'WRITE') +
    '</div>' +
    (error ? '<p class="compose-error" role="alert">' + esc(error) + '</p>' : '') +
    '<textarea class="compose-title" name="title" id="article-title" aria-label="제목" placeholder="제목" rows="2" maxlength="200" required>' +
    esc(d.title || '') +
    '</textarea><div class="compose-excerpt-wrap"><label for="excerpt" class="compose-excerpt-label">글 요약 (제목 아래에 표시)</label><textarea class="compose-excerpt" id="excerpt" name="excerpt" maxlength="500" rows="2" placeholder="핵심 내용을 짧은 명사형으로 입력하세요">' +
    esc(d.excerpt || '') +
    '</textarea></div><div class="title-rule"></div><div id="visual-body" class="visual-body" contenteditable="true" role="textbox" aria-multiline="true" aria-label="본문" data-placeholder="내용을 입력하세요."></div><textarea name="body" id="source-body" hidden>' +
    esc(d.body || '') +
    '</textarea><noscript>글쓰기 기능에는 JavaScript가 필요합니다.</noscript><div class="compose-count" id="compose-count"></div></div></div><input type="file" id="compose-image" accept="image/png,image/jpeg,image/webp,image/gif" hidden><div class="panel-shade" id="panel-shade" hidden></div><aside class="publish-panel" id="publish-panel" hidden aria-label="발행 설정"><div class="panel-heading"><h2>발행 설정</h2><button type="button" class="quiet" data-cmd="close">✕</button></div>' +
    '<fieldset><legend>Featured Post (홈페이지 고정)</legend><p class="panel-note">최대 5개를 메인페이지 상단에 표시합니다. 같은 위치에 지정한 글이 여러 개면 가장 최근 수정된 글을 표시합니다.</p>' +
    ['', '1', '2', '3', '4', '5']
      .map(
        (slot) =>
          '<label class="choice"><input type="radio" name="featuredSlot" value="' +
          slot +
          '" ' +
          (String(d.featuredSlot || '') === slot ? 'checked' : '') +
          '> ' +
          (slot ? slot + '번 위치' : '고정하지 않음') +
          '</label>'
      )
      .join('') +
    '</fieldset>' +
    categoryControls +
    '' +
    field('tags', '태그', 'placeholder="태그를 쉼표로 구분" maxlength="500"') +
    field(
      'slug',
      '게시글 URL',
      'required maxlength="100" pattern="[a-z0-9]+(-[a-z0-9]+)*" ' + (edit ? 'readonly' : 'placeholder="article-url"')
    ) +
    '' +
    field('publishDate', '발행일', 'type="date" required') +
    field('image', '대표 이미지', 'placeholder="이미지 URL" maxlength="500"') +
    '<button type="button" class="quiet cover" data-cmd="cover">대표 이미지 첨부</button>' +
    field('imageAlt', '대표 이미지 ALT', 'maxlength="300"') +
    '<details><summary>SEO 설정</summary>' +
    field('seoTitle', '메타 타이틀', 'maxlength="200"') +
    field('seoDescription', '메타 디스크립션', 'maxlength="500"') +
    field('canonical', 'Canonical URL', 'maxlength="500"') +
    field('ogImage', 'OG 이미지 URL', 'maxlength="500"') +
    '<label class="check"><input type="checkbox" name="noindex" value="1" ' +
    (d.noindex === '1' ? 'checked' : '') +
    '> 검색엔진 색인 제외</label></details><p class="panel-note">발행하면 GitHub에 저장되고 Cloudflare 빌드 후 사이트에 표시됩니다. 사이트 비공개 초안도 공개 GitHub 저장소에서는 열람될 수 있습니다.</p><div class="panel-actions"><button type="button" class="quiet" data-cmd="serverdraft">임시저장</button><button type="submit" class="publish">발행</button></div></aside><dialog id="save-result" class="save-result" aria-labelledby="save-result-title"><div class="result-icon" id="save-result-icon" aria-hidden="true"></div><h2 id="save-result-title"></h2><p id="save-result-message" role="status" aria-live="polite"></p><div class="result-actions"><button type="button" class="quiet" data-cmd="resultclose" id="save-result-close">확인</button><a class="quiet" href="/admin" id="save-result-list" hidden>글 목록</a><a class="publish" id="save-result-view" target="_blank" rel="noopener noreferrer" hidden>게시글 보기</a><button type="button" class="quiet" data-cmd="recheck" id="save-result-recheck" hidden>배포 상태 확인</button></div></dialog><div id="preview-modal" class="preview-modal" hidden><div class="preview-bar"><strong>미리보기</strong><button type="button" class="quiet" data-cmd="previewclose">닫기</button></div><article id="preview-content"></article></div></form></div>'
  );
}
export const composeHead =
  '<link rel="stylesheet" href="/kore-compose.css?v=20261216-9"><script src="/kore-compose-v4.js?v=20261216-11" defer></script>';
