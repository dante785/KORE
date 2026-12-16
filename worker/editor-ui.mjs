import { load, dump } from 'js-yaml';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today = () => new Date(Date.now()+9*3600000).toISOString().slice(0,10);
const object = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
export function parsePost(raw) {
  const match = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(raw);
  if(!match) throw new Error('Invalid article frontmatter');
  const meta = object(load(match[1]));
  return {meta, body:raw.slice(match[0].length).replace(/^\r?\n/,'')};
}
function dateValue(v) {
  if(!v) return '';
  const d=new Date(v);
  return Number.isNaN(d.getTime())?'':new Date(d.getTime()+9*3600000).toISOString().slice(0,10);
}
export function postFields(slug,sha,parsed) {
  const m=parsed.meta, md=object(m.metadata);
  return {slug,sha,title:m.title,excerpt:m.excerpt,category:m.category,tags:Array.isArray(m.tags)?m.tags.join(', '):'',publishDate:dateValue(m.publishDate)||today(),image:m.image,imageAlt:m.imageAlt,body:parsed.body,seoTitle:md.title,seoDescription:md.description,canonical:md.canonical,ogImage:md.openGraph?.images?.[0]?.url,noindex:md.robots?.index===false?'1':'',draft:m.draft===true,featuredSlot:m.featuredSlot?String(m.featuredSlot):''};
}
export function readFields(form) {
  const d={};
  for(const key of ['slug','sha','title','excerpt','category','tags','publishDate','image','imageAlt','seoTitle','seoDescription','canonical','ogImage','noindex','intent','featuredSlot'])d[key]=String(form.get(key)||'').trim();
  d.body=String(form.get('body')||'');
  d.draft=d.intent==='draft';
  return d;
}
const slugOk=s=>/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)&&s.length<=100;
const dateOk=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const https=s=>{try{return new URL(s).protocol==='https:';}catch{return false;}};
const media=s=>/^\/uploads\/[a-zA-Z0-9_-]+\.(png|jpe?g|webp|gif)$/.test(s)||https(s);
export function validateFields(d) {
  if(d.featuredSlot&&!['1','2','3'].includes(d.featuredSlot))return '홈페이지 고정 위치를 확인하세요.';
  if(!slugOk(d.slug))return 'URL은 영문 소문자, 숫자, 하이픈으로 입력하세요.';
  if(!d.title||d.title.length>200)return '제목을 200자 이내로 입력하세요.';
  if(!dateOk(d.publishDate))return '발행일을 확인하세요.';
  if(!d.draft&&(!d.excerpt||!d.category||!d.body.trim()))return '발행하려면 소개문, 카테고리, 본문을 입력하세요.';
  for(const [key,max] of Object.entries({excerpt:500,category:80,tags:500,image:500,imageAlt:300,body:150000,seoTitle:200,seoDescription:500,canonical:500,ogImage:500}))if(d[key].length>max)return '입력 글자 수를 확인하세요: '+key;
  if(d.canonical&&!https(d.canonical))return 'Canonical은 HTTPS 주소로 입력하세요.';
  if((d.image&&!media(d.image))||(d.ogImage&&!media(d.ogImage)))return '이미지 URL을 확인하세요.';
  return '';
}
export function serializePost(d,original={}) {
  const m={...original,title:d.title,draft:d.draft,excerpt:d.excerpt,category:d.category,tags:d.tags.split(',').map(s=>s.trim()).filter(Boolean)};
  if(d.featuredSlot)m.featuredSlot=Number(d.featuredSlot);else delete m.featuredSlot;
  if(!m.author)m.author='Choi Korea';
  if(!m.publishDate||dateValue(m.publishDate)!==d.publishDate)m.publishDate=d.publishDate+'T00:00:00+09:00';
  if(!d.draft)m.updateDate=new Date(Math.max(Date.now(),new Date(m.publishDate).getTime(),Number.isFinite(Date.parse(original.updateDate))?Date.parse(original.updateDate)+1:0)).toISOString();
  if(d.image){m.image=d.image;m.imageAlt=d.imageAlt;}else{delete m.image;delete m.imageAlt;}
  const md={...object(m.metadata)};
  for(const [key,val] of [['title',d.seoTitle],['description',d.seoDescription],['canonical',d.canonical]]){if(val)md[key]=val;else delete md[key];}
  if(d.ogImage)md.openGraph={...object(md.openGraph),images:[{...object(md.openGraph?.images?.[0]),url:d.ogImage},...(md.openGraph?.images||[]).slice(1)]};
  else if(md.openGraph){md.openGraph={...md.openGraph};delete md.openGraph.images;}
  if(d.noindex==='1')md.robots={...object(md.robots),index:false};
  else if(md.robots){md.robots={...md.robots};delete md.robots.index;}
  if(Object.keys(md).length)m.metadata=md;
  return '---\n'+dump(m,{noRefs:true,lineWidth:-1})+'---\n\n'+d.body.replace(/\s*$/,'')+'\n';
}
export function editorPage(d={},error='') {
  const edit=Boolean(d.sha);
  const field=(name,label,attrs='')=>'<label for="'+name+'">'+label+'</label><input id="'+name+'" name="'+name+'" value="'+esc(d[name]||'')+'" '+attrs+'>';
  const tool=(cmd,icon,label)=>'<button type="button" class="insert-tool" data-cmd="'+cmd+'"><span aria-hidden="true">'+icon+'</span><small>'+label+'</small></button>';
  const sections=[{name:'Insights',topics:['Technical SEO','Content SEO','GEO / AI Search','Analytics','Case Study']},{name:'Research',topics:['검색 실험','방법론','산업 분석']},{name:'Journal',topics:['커리어','일과 삶','생각과 일상']}];
  const currentSection=['Research','Journal'].includes(d.category)?d.category:(d.category?'Insights':'');
  const currentTags=String(d.tags||'').split(',').map(x=>x.trim());
  const categoryControls='<input type="hidden" id="category" name="category" value="'+esc(d.category||'')+'"><fieldset><legend>게시 영역</legend>'+sections.map(s=>'<label class="choice"><input type="radio" name="editor-section" value="'+s.name+'" '+(currentSection===s.name?'checked':'')+'> '+s.name+'</label>').join('')+'</fieldset>'+sections.map(s=>'<fieldset data-topic-section="'+s.name+'" '+(currentSection===s.name?'':'disabled hidden')+'><legend>세부 주제</legend>'+s.topics.map(t=>'<label class="choice"><input type="'+(s.name==='Insights'?'radio':'checkbox')+'" name="topic-'+s.name+'" value="'+esc(t)+'" '+((s.name==='Insights'?d.category===t:currentTags.includes(t))?'checked':'')+'> '+esc(t)+'</label>').join('')+(s.name==='Insights'?'<label class="choice"><input type="radio" name="topic-Insights" value="__custom" '+(currentSection==='Insights'&&!s.topics.includes(d.category)?'checked':'')+'> 직접 입력</label><input id="custom-category" maxlength="80" placeholder="카테고리명" value="'+esc(currentSection==='Insights'&&!s.topics.includes(d.category)?d.category:'')+'" '+(currentSection==='Insights'&&!s.topics.includes(d.category)?'':'disabled hidden')+'>':'')+'</fieldset>').join('');
  return '<div class="compose"><form method="post" action="/admin/save" id="kore-compose" data-published="'+(edit&&!d.draft?"true":"false")+'">'+(edit?'<input type="hidden" name="sha" value="'+esc(d.sha)+'">':'')+'<input type="hidden" name="intent" value="publish"><div class="compose-top"><div class="brand"><a href="/admin">KORE<span>.</span></a><span class="sep"></span><span>'+ (edit?'글 수정':'글쓰기')+'</span></div><div class="top-actions"><span id="editor-status" role="status"></span><a class="quiet" href="/admin">글 목록</a><button type="button" class="quiet" data-cmd="restore">불러오기</button><button type="button" class="quiet" data-cmd="serverdraft">임시저장</button><button type="button" class="publish" data-cmd="settings">발행</button></div></div><div class="compose-tools" aria-label="편집 도구">'+tool('image','▧','사진')+tool('quote','❝','인용구')+tool('rule','━','구분선')+tool('link','↗','링크')+tool('code','&lt;/&gt;','소스코드')+tool('table','▦','표')+tool('preview','◫','미리보기')+'</div><div class="format-tools" role="toolbar" aria-label="텍스트 서식"><select id="paragraph-style" aria-label="문단 스타일"><option value="p">본문</option><option value="h2">제목 1 (H2)</option><option value="h3">제목 2 (H3)</option><option value="h4">제목 3 (H4)</option></select><select id="font-family" aria-label="글꼴" title="글꼴 선택"><option value="Noto Sans KR">Noto Sans KR</option><option value="Malgun Gothic">맑은 고딕</option><option value="Noto Serif KR">명조</option><option value="Arial">Arial</option><option value="Georgia">Georgia</option><option value="monospace">고정폭</option></select><span class="tool-sep"></span><button type="button" class="align-tool" data-cmd="justifyLeft" title="왼쪽 정렬" aria-label="왼쪽 정렬" aria-pressed="false"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 4H18 M2 8H12 M2 12H18 M2 16H12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button><button type="button" class="align-tool" data-cmd="justifyCenter" title="가운데 정렬" aria-label="가운데 정렬" aria-pressed="false"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 4H18 M5 8H15 M2 12H18 M5 16H15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button><button type="button" class="align-tool" data-cmd="justifyRight" title="오른쪽 정렬" aria-label="오른쪽 정렬" aria-pressed="false"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 4H18 M8 8H18 M2 12H18 M8 16H18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button><button type="button" class="align-tool" data-cmd="justifyFull" title="양쪽 정렬" aria-label="양쪽 정렬" aria-pressed="false"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 4H18 M2 8H18 M2 12H18 M2 16H18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button><span class="tool-sep"></span><button type="button" data-cmd="bold" title="굵게"><b>B</b></button><button type="button" data-cmd="italic" title="기울임"><i>I</i></button><button type="button" data-cmd="strikeThrough" title="취소선"><s>S</s></button><span class="tool-sep"></span><button type="button" data-cmd="insertUnorderedList" title="글머리 기호">☷</button><button type="button" data-cmd="insertOrderedList" title="번호 목록">1.</button><button type="button" data-cmd="inlinecode" title="인라인 코드">&lt;&gt;</button><span class="tool-sep"></span><button type="button" data-cmd="undo" title="실행 취소">↶</button><button type="button" data-cmd="redo" title="다시 실행">↷</button><button type="button" data-cmd="removeFormat" title="서식 제거">Tx</button></div><div class="compose-work"><div class="compose-paper"><div class="compose-meta">KORE / '+(edit?'EDIT':'WRITE')+'</div>'+(error?'<p class="compose-error" role="alert">'+esc(error)+'</p>':'')+'<textarea class="compose-title" name="title" id="article-title" aria-label="제목" placeholder="제목" rows="2" maxlength="200" required>'+esc(d.title||'')+'</textarea><div class="compose-excerpt-wrap"><label for="excerpt" class="compose-excerpt-label">글 요약 (제목 아래에 표시)</label><textarea class="compose-excerpt" id="excerpt" name="excerpt" maxlength="500" rows="2" placeholder="핵심 내용을 짧은 명사형으로 입력하세요">'+esc(d.excerpt||'')+'</textarea></div><div class="title-rule"></div><div id="visual-body" class="visual-body" contenteditable="true" role="textbox" aria-multiline="true" aria-label="본문" data-placeholder="내용을 입력하세요."></div><textarea name="body" id="source-body" hidden>'+esc(d.body||'')+'</textarea><noscript>글쓰기 기능에는 JavaScript가 필요합니다.</noscript><div class="compose-count" id="compose-count"></div></div></div><input type="file" id="compose-image" accept="image/png,image/jpeg,image/webp,image/gif" hidden><div class="panel-shade" id="panel-shade" hidden></div><aside class="publish-panel" id="publish-panel" hidden aria-label="발행 설정"><div class="panel-heading"><h2>발행 설정</h2><button type="button" class="quiet" data-cmd="close">✕</button></div>'+'<fieldset><legend>Featured Post (홈페이지 고정)</legend><p class="panel-note">최대 3개를 메인페이지 상단에 표시합니다. 같은 위치에 지정한 글이 여러 개면 가장 최근 수정된 글을 표시합니다.</p>'+['','1','2','3'].map(slot=>'<label class="choice"><input type="radio" name="featuredSlot" value="'+slot+'" '+(String(d.featuredSlot||'')===slot?'checked':'')+'> '+(slot?slot+'번 위치':'고정하지 않음')+'</label>').join('')+'</fieldset>'+categoryControls+''+field('tags','태그','placeholder="태그를 쉼표로 구분" maxlength="500"')+field('slug','게시글 URL','required maxlength="100" pattern="[a-z0-9]+(-[a-z0-9]+)*" '+(edit?'readonly':'placeholder="article-url"'))+''+field('publishDate','발행일','type="date" required')+field('image','대표 이미지','placeholder="이미지 URL" maxlength="500"')+'<button type="button" class="quiet cover" data-cmd="cover">대표 이미지 첨부</button>'+field('imageAlt','대표 이미지 ALT','maxlength="300"')+'<details><summary>SEO 설정</summary>'+field('seoTitle','메타 타이틀','maxlength="200"')+field('seoDescription','메타 디스크립션','maxlength="500"')+field('canonical','Canonical URL','maxlength="500"')+field('ogImage','OG 이미지 URL','maxlength="500"')+'<label class="check"><input type="checkbox" name="noindex" value="1" '+(d.noindex==='1'?'checked':'')+'> 검색엔진 색인 제외</label></details><p class="panel-note">발행하면 GitHub에 저장되고 Cloudflare 빌드 후 사이트에 표시됩니다. 사이트 비공개 초안도 공개 GitHub 저장소에서는 열람될 수 있습니다.</p><div class="panel-actions"><button type="button" class="quiet" data-cmd="serverdraft">임시저장</button><button type="submit" class="publish">발행</button></div></aside><dialog id="save-result" class="save-result" aria-labelledby="save-result-title"><div class="result-icon" id="save-result-icon" aria-hidden="true"></div><h2 id="save-result-title"></h2><p id="save-result-message" role="status" aria-live="polite"></p><div class="result-actions"><button type="button" class="quiet" data-cmd="resultclose" id="save-result-close">확인</button><a class="quiet" href="/admin" id="save-result-list" hidden>글 목록</a><a class="publish" id="save-result-view" target="_blank" rel="noopener noreferrer" hidden>게시글 보기</a><button type="button" class="quiet" data-cmd="recheck" id="save-result-recheck" hidden>배포 상태 확인</button></div></dialog><div id="preview-modal" class="preview-modal" hidden><div class="preview-bar"><strong>미리보기</strong><button type="button" class="quiet" data-cmd="previewclose">닫기</button></div><article id="preview-content"></article></div></form></div>';
}
export const composeHead='<link rel="stylesheet" href="/kore-compose.css?v=20261216-6"><script src="/kore-compose-v4.js" defer></script>';
