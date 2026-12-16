const repo = "dante785/KORE";
const enc = new TextEncoder();
const cookieName = "__Host-kore-admin";
const ttl = 8 * 60 * 60;
const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const base64 = bytes => { let s = ""; for (let i=0;i<bytes.length;i+=8192) s += String.fromCharCode(...bytes.subarray(i,i+8192)); return btoa(s); };
const hex = bytes => Array.from(new Uint8Array(bytes), b=>b.toString(16).padStart(2,"0")).join("");
const configured = env => typeof env.ADMIN_PASSWORD === "string" && env.ADMIN_PASSWORD.length >= 24 && typeof env.GITHUB_TOKEN === "string" && Boolean(env.GITHUB_TOKEN.trim());
async function sign(value,env) {
  const key=await crypto.subtle.importKey("raw",enc.encode(env.ADMIN_PASSWORD),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return hex(await crypto.subtle.sign("HMAC",key,enc.encode("kore-session-v1:"+value)));
}
function equal(a,b) { if(a.length!==b.length)return false; let diff=0; for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0; }
async function authenticated(req,env) {
  if(!configured(env))return false;
  const token=(req.headers.get("Cookie")||"").split(/;\s*/).find(x=>x.startsWith(cookieName+"="))?.slice(cookieName.length+1);
  if(!token || !/^\d{10,12}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(token))return false;
  const [exp,nonce,sig]=token.split(".");
  const now=Math.floor(Date.now()/1000);
  return Number(exp)>now && Number(exp)<=now+ttl && equal(sig,await sign(exp+"."+nonce,env));
}
const security = {"Cache-Control":"no-store, private","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff","Referrer-Policy":"same-origin","Content-Security-Policy":"default-src 'none'; script-src 'self'; connect-src 'self'; img-src 'self' https:; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"};
const html=(title,body,status=200)=>new Response('<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+escape(title)+' | KORE</title><style> *{box-sizing:border-box}body{margin:0;font:15px/1.65 system-ui,"Noto Sans KR",sans-serif;color:#202632;background:#fff;word-break:keep-all}header{border-bottom:1px solid #e5e7eb;padding:18px max(20px,calc((100% - 800px)/2));display:flex;align-items:center;justify-content:space-between;gap:12px}main{max-width:840px;margin:42px auto;padding:0 20px 50px}h1{font-size:29px;line-height:1.35;letter-spacing:-.045em;margin:0 0 22px}h2{font-size:19px}a{color:inherit;text-decoration:none}a:hover{text-decoration:underline}label{display:block;font-weight:600;margin:16px 0 6px}input,textarea,select{width:100%;padding:10px 12px;border:1px solid #cbd5e1;border-radius:5px;font:inherit;background:#fff;color:#202632}textarea{resize:vertical}textarea[name=body]{min-height:340px;font:14px/1.7 ui-monospace,monospace}button,.button{display:inline-block;background:#202632;color:#fff;border:0;padding:10px 18px;border-radius:5px;font:inherit;font-weight:600;cursor:pointer}button.secondary,.secondary{background:#e9edf2;color:#202632}small,.muted{color:#64748b} .error{color:#a21b25} .actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:20px} .login{max-width:410px;margin:60px auto} .entry{border-bottom:1px solid #e5e7eb;padding:12px 0;display:flex;justify-content:space-between;gap:16px} @media(max-width:600px){main{margin-top:24px}h1{font-size:25px}} .editor-tools{display:flex;flex-wrap:wrap;gap:5px;padding:8px;border:1px solid #cbd5e1;border-bottom:0;border-radius:5px 5px 0 0;background:#f8fafc}.editor-tools button{padding:5px 10px;background:#e9edf2;color:#202632;font-size:13px}.editor-preview{border:1px solid #cbd5e1;padding:20px;margin-top:12px;min-height:160px;overflow-wrap:anywhere}.editor-preview img{max-width:100%;height:auto}.editor-preview pre{white-space:pre-wrap}.editor-preview table{border-collapse:collapse}.editor-preview td,.editor-preview th{border:1px solid #cbd5e1;padding:6px}details{margin-top:20px;border:1px solid #e2e8f0;border-radius:6px;padding:12px}summary{cursor:pointer;font-weight:600}</style><script src="/kore-editor.js" defer></script></head><body><header><a href="/"><strong>KORE.</strong></a><a href="/">블로그로 돌아가기</a></header><main>'+body+'</main></body></html>',{status,headers:{...security,"Content-Type":"text/html; charset=utf-8"}});
const json=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{...security,"Content-Type":"application/json"}});
const redirect=(location,extra={})=>new Response(null,{status:303,headers:{...security,Location:location,...extra}});
const cookie=(value,maxAge)=>cookieName+"="+value+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age="+maxAge;
const sameOrigin = req => {
  const expected = new URL(req.url).origin;
  const origin = req.headers.get("Origin");
  const site = req.headers.get("Sec-Fetch-Site");
  if (site && site !== "same-origin") return false;
  if (origin && origin !== "null") return origin === expected;
  return site === "same-origin";
};
const gh=async(env,path,options={})=>fetch("https://api.github.com/repos/"+repo+"/contents/"+path,{...options,headers:{"Authorization":"Bearer "+env.GITHUB_TOKEN,"Accept":"application/vnd.github+json","User-Agent":"KORE-Admin","X-GitHub-Api-Version":"2022-11-28","Content-Type":"application/json",...options.headers}});
const slugOk=s=>typeof s==="string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) && s.length<=100;
const dateOk=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const postPath=slug=>"src/data/post/"+slug+".md";
const yq=JSON.stringify;
const login=(error="",status=200)=>html("로그인",'<section class="login"><h1>관리자 로그인</h1><p class="muted">KORE 게시글 관리</p>'+ (error?'<p class="error">'+escape(error)+'</p>':'')+'<form method="post" action="/admin/login"><label for="password">비밀번호</label><input id="password" name="password" type="password" autocomplete="current-password" required maxlength="256"><div class="actions"><button type="submit">로그인</button></div></form></section>',status);
const toolbar='<div class="actions"><a class="button" href="/admin/new">새 글 작성</a><a class="button secondary" href="/admin">게시글 관리</a><form method="post" action="/admin/logout"><button class="secondary">로그아웃</button></form></div>';
function editor(error="",data={},status=200){
 const field=(name,label,extra="")=>'<label for="'+name+'">'+label+'</label><input id="'+name+'" name="'+name+'" value="'+escape(data[name]||"")+'" '+extra+'>';
 return html("글 작성",'<h1>새 글 작성</h1>'+toolbar+(error?'<p class="error">'+escape(error)+'</p>':'')+'<form method="post" action="/admin/publish" id="kore-editor">'+field("title","제목 (H1)",'required maxlength="200"')+field("slug","URL 슬러그 (영문 소문자와 하이픈)",'required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxlength="100" placeholder="technical-seo-guide"')+field("excerpt","소개문",'required maxlength="500"')+field("category","카테고리",'required maxlength="80" placeholder="Technical SEO"')+field("tags","태그 (쉼표로 구분)",'maxlength="500"')+field("publishDate","발행일",'type="date" required')+field("image","대표 이미지 경로 (선택)",'placeholder="/uploads/example.webp" maxlength="500"')+field("imageAlt","대표 이미지 ALT (선택)",'maxlength="300"')+'<button type="button" class="secondary" data-upload="cover">대표 이미지 업로드</button><details><summary>SEO 세부 설정</summary>'+field("seoTitle","SEO 타이틀 (선택)",'maxlength="200"')+field("seoDescription","메타 디스크립션 (선택)",'maxlength="500"')+field("canonical","Canonical URL (선택)",'type="url" maxlength="500"')+field("ogImage","OG 이미지 URL (선택)",'maxlength="500"')+'<label><input style="width:auto" type="checkbox" name="noindex" value="1" '+(data.noindex==="1"?"checked":"")+'> 검색엔진 색인 제외 (noindex)</label></details><label for="body">본문</label><div class="editor-tools"><button type="button" data-format="h2">H2</button><button type="button" data-format="h3">H3</button><button type="button" data-format="bold">굵게</button><button type="button" data-format="italic">기울임</button><button type="button" data-format="link">링크</button><button type="button" data-format="list">목록</button><button type="button" data-format="table">표</button><button type="button" data-format="code">코드</button><button type="button" data-upload="body">이미지</button><button type="button" data-format="preview">미리보기</button></div><textarea id="body" name="body" required maxlength="150000" placeholder="## 소제목">'+escape(data.body||"")+'</textarea><div id="kore-preview" class="editor-preview" hidden></div><small>Markdown 입력, 이미지 붙여넣기 및 미리보기를 지원합니다. 업로드한 이미지는 공개 저장소에 저장됩니다.</small><input type="file" id="kore-upload" accept="image/png,image/jpeg,image/webp,image/gif" hidden style="display:none"><p id="kore-editor-status" role="status" class="muted"></p><div class="actions"><button type="submit">게시글 발행</button><button type="button" class="secondary" data-format="draft">이 브라우저에 임시저장</button><button type="button" class="secondary" data-format="restore">임시저장 불러오기</button></div><p class="muted">발행하면 GitHub에 저장되고 기존 Cloudflare 배포를 통해 공개됩니다.</p></form>',status);
}
function editForm(slug,sha,raw,error="",status=200){
 return html("글 수정",'<h1>게시글 수정</h1>'+toolbar+(error?'<p class="error">'+escape(error)+'</p>':'')+'<p class="muted">기존 메타데이터와 본문을 유지하면서 Markdown을 수정합니다.</p><form method="post" action="/admin/edit"><input type="hidden" name="slug" value="'+escape(slug)+'"><input type="hidden" name="sha" value="'+escape(sha)+'"><label for="body">게시글 전체 (YAML + Markdown)</label><textarea id="body" name="body" required maxlength="150000" style="min-height:550px">'+escape(raw)+'</textarea><div class="actions"><button>수정 내용 발행</button></div></form>',status);
}
async function handle(req,env){
 const url=new URL(req.url),path=url.pathname.replace(/\/+$/,"")||"/";
 if(path==="/api/admin/session")return json({admin:await authenticated(req,env)});
 if(!path.startsWith("/admin")||!(path==="/admin"||path.startsWith("/admin/")))return env.ASSETS.fetch(req);
 if(req.method==="POST"&&!sameOrigin(req))return html("접근 거부","<h1>잘못된 요청입니다.</h1>",403);
 if(!configured(env)){
  const issues=[];
  if(typeof env.ADMIN_PASSWORD!=="string" || !env.ADMIN_PASSWORD) issues.push("ADMIN_PASSWORD: 런타임 Secret이 전달되지 않았습니다.");
  else if(env.ADMIN_PASSWORD.length<24) issues.push("ADMIN_PASSWORD: 비밀번호가 24자 미만입니다.");
  if(typeof env.GITHUB_TOKEN!=="string" || !env.GITHUB_TOKEN.trim()) issues.push("GITHUB_TOKEN: 런타임 Secret이 전달되지 않았습니다.");
  return html("관리자 설정","<h1>관리자 설정 확인</h1><p>다음 항목을 Cloudflare Worker의 Runtime variables and secrets에서 수정하세요.</p><ul>"+issues.map(issue=>"<li>"+escape(issue)+"</li>").join("")+"</ul><p class='muted'>보안상 실제 Secret 값은 표시하지 않습니다.</p><small>진단 버전: 2</small>",503);
 }
 if(path==="/admin/login"&&req.method==="POST"){
  if(env.LOGIN_LIMIT){const limited=await env.LOGIN_LIMIT.limit({key:req.headers.get("CF-Connecting-IP")||"unknown"});if(!limited.success)return login("로그인 시도 횟수를 초과했습니다.",429);}
  const form=await req.formData(),pw=String(form.get("password")||"");
  if(pw.length>256)return login("비밀번호를 확인하세요.",401);
  const digest=async s=>hex(await crypto.subtle.digest("SHA-256",enc.encode(s)));
  if(!equal(await digest(pw),await digest(env.ADMIN_PASSWORD)))return login("비밀번호를 확인하세요.",401);
  const value=Math.floor(Date.now()/1000+ttl)+"."+hex(crypto.getRandomValues(new Uint8Array(16)));
  return redirect("/admin",{"Set-Cookie":cookie(value+"."+await sign(value,env),ttl)});
 }
 if(!await authenticated(req,env))return req.method==="GET"?login():html("로그인 필요","<h1>관리자 로그인이 필요합니다.</h1>",401);
 if(path==="/admin/logout"&&req.method==="POST")return redirect("/admin",{"Set-Cookie":cookie("",0)});
 if(path==="/admin"&&req.method==="GET"){
   const res=await gh(env,"src/data/post?ref=main");
   if(!res.ok)return html("게시글 관리","<h1>게시글 관리</h1>"+toolbar+"<p class='error'>GitHub 글 목록을 불러오지 못했습니다. 토큰 권한을 확인하세요.</p>",502);
   const files=(await res.json()).filter(f=>f.type==="file"&&f.name.endsWith(".md"));
   return html("게시글 관리","<h1>게시글 관리</h1>"+toolbar+"<h2>기존 게시글</h2>"+files.map(f=>'<div class="entry"><span>'+escape(f.name)+'</span><a href="/admin/edit?slug='+encodeURIComponent(f.name.slice(0,-3))+'">수정</a></div>').join(""));
 }
 if(path==="/admin/upload"&&req.method==="POST"){
   const size=Number(req.headers.get("Content-Length")||0);
   if(size>9*1024*1024)return json({error:"이미지는 8MB 이하만 업로드할 수 있습니다."},413);
   const f=await req.formData(),file=f.get("image");
   if(!file||typeof file.arrayBuffer!=="function"||file.size<12||file.size>8*1024*1024)return json({error:"이미지 파일과 크기를 확인하세요."},400);
   const bytes=new Uint8Array(await file.arrayBuffer());
   const prefix=String.fromCharCode(...bytes.slice(0,12));
   let ext="";
   if(bytes[0]===0x89&&prefix.slice(1,4)==="PNG"&&bytes[4]===13&&bytes[5]===10&&bytes[6]===26&&bytes[7]===10)ext="png";
   else if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)ext="jpg";
   else if(prefix.startsWith("RIFF")&&prefix.slice(8,12)==="WEBP")ext="webp";
   else if(prefix.startsWith("GIF87a")||prefix.startsWith("GIF89a"))ext="gif";
   if(!ext)return json({error:"PNG, JPEG, WebP, GIF만 지원합니다."},400);
   const name=crypto.randomUUID()+"."+ext;
   const res=await gh(env,"public/uploads/"+name,{method:"PUT",body:JSON.stringify({message:"Upload article image",content:base64(bytes),branch:"main"})});
   if(!res.ok)return json({error:"이미지 저장에 실패했습니다. GitHub 권한을 확인하세요."},502);
   return json({url:"/uploads/"+name});
 }
 if(path==="/admin/new"&&req.method==="GET")return editor("",{publishDate:new Date(Date.now()+9*3600000).toISOString().slice(0,10)});
 if(path==="/admin/publish"&&req.method==="POST"){
   const form=await req.formData(),d={}; for(const key of ["title","slug","excerpt","category","tags","publishDate","image","imageAlt","body","seoTitle","seoDescription","canonical","ogImage","noindex"])d[key]=String(form.get(key)||"").trim();
   if(!slugOk(d.slug)||!dateOk(d.publishDate)||!d.title||!d.excerpt||!d.category||!d.body||d.title.length>200||d.excerpt.length>500||d.category.length>80||d.body.length>150000||d.tags.length>500||d.image.length>500||d.imageAlt.length>300|| (d.image&&!/^(\/uploads\/|https:\/\/)/.test(d.image)))return editor("필수 항목 및 입력 형식을 확인하세요.",d,400);
   const existing=await gh(env,postPath(d.slug)+"?ref=main");
   if(existing.status!==404)return editor(existing.ok?"이미 사용 중인 URL입니다.":"GitHub 연결을 확인하세요.",d,409);
   const tags=d.tags.split(",").map(x=>x.trim()).filter(Boolean);
   const isHttps=s=>{try{return new URL(s).protocol==="https:";}catch{return false;}};
   if(d.seoTitle.length>200||d.seoDescription.length>500||d.canonical.length>500||d.ogImage.length>500||(d.canonical&&!isHttps(d.canonical))||(d.ogImage&&!d.ogImage.startsWith("/uploads/")&&!isHttps(d.ogImage)))return editor("SEO 설정의 URL 및 길이를 확인하세요.",d,400);
   const metadata={};
   if(d.seoTitle)metadata.title=d.seoTitle;
   if(d.seoDescription)metadata.description=d.seoDescription;
   if(d.canonical)metadata.canonical=d.canonical;
   if(d.ogImage)metadata.openGraph={images:[{url:d.ogImage}]};
   if(d.noindex==="1")metadata.robots={index:false,follow:true};

   const raw="---\n"+["title: "+yq(d.title),"excerpt: "+yq(d.excerpt),"category: "+yq(d.category),"publishDate: "+d.publishDate,"author: "+yq("Choi Korea"),"draft: false","tags: "+yq(tags),...(Object.keys(metadata).length?["metadata: "+JSON.stringify(metadata)]:[]),...(d.image?["image: "+yq(d.image),"imageAlt: "+yq(d.imageAlt)]:[])].join("\n")+"\n---\n\n"+d.body+"\n";
   const res=await gh(env,postPath(d.slug),{method:"PUT",body:JSON.stringify({message:"Publish article: "+d.slug,content:base64(enc.encode(raw)),branch:"main"})});
   if(!res.ok)return editor("발행에 실패했습니다. 저장소 권한 또는 URL 중복을 확인하세요.",d,502);
   return html("발행 요청 완료","<h1>발행 요청 완료</h1><p>GitHub에 저장되었습니다. Cloudflare 빌드가 성공하면 게시글이 공개됩니다.</p>"+toolbar+'<p><a href="/articles/'+escape(d.slug)+'">게시글 주소 확인</a></p>');
 }
 if(path==="/admin/edit"&&req.method==="GET"){
   const slug=url.searchParams.get("slug")||"";
   if(!slugOk(slug))return html("잘못된 URL","<h1>잘못된 URL입니다.</h1>",400);
   const res=await gh(env,postPath(slug)+"?ref=main");
   if(!res.ok)return html("글 조회 실패","<h1>게시글을 찾지 못했습니다.</h1>",404);
   const file=await res.json(),raw=new TextDecoder().decode(Uint8Array.from(atob(file.content.replace(/\s/g,"")),c=>c.charCodeAt(0)));
   return editForm(slug,file.sha,raw);
 }
 if(path==="/admin/edit"&&req.method==="POST"){
   const f=await req.formData(),slug=String(f.get("slug")||""),sha=String(f.get("sha")||""),body=String(f.get("body")||"");
   if(!slugOk(slug)||!/^[a-f0-9]{40}$/.test(sha)||!body.startsWith("---\n")||body.length>150000)return html("잘못된 입력","<h1>메타데이터 및 입력을 확인하세요.</h1>",400);
   const res=await gh(env,postPath(slug),{method:"PUT",body:JSON.stringify({message:"Update article: "+slug,content:base64(enc.encode(body)),sha,branch:"main"})});
   if(!res.ok)return editForm(slug,sha,body,"저장하지 못했습니다. 다른 수정 사항 또는 권한을 확인하세요.",409);
   return html("수정 요청 완료","<h1>수정 요청 완료</h1><p>GitHub에 저장되었습니다. Cloudflare 배포 결과를 확인하세요.</p>"+toolbar);
 }
 return html("페이지 없음","<h1>페이지를 찾을 수 없습니다.</h1>",404);
}
export default {async fetch(req,env){try{return await handle(req,env)}catch{return html("오류","<h1>요청 처리 중 오류가 발생했습니다.</h1><p>관리자 설정 및 배포 상태를 확인하세요.</p>",500)}}};
