import json, re, urllib.request, urllib.error, urllib.parse, concurrent.futures, xml.etree.ElementTree as ET
from html.parser import HTMLParser
from datetime import datetime, timezone
BASE = 'https://kore.phileschoco.workers.dev'
AGENTS = {'browser':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36','Googlebot':'Googlebot/2.1 (+http://www.google.com/bot.html)','bingbot':'bingbot/2.0 (+http://www.bing.com/bingbot.htm)','OAI-SearchBot':'OAI-SearchBot/1.0 (+https://openai.com/searchbot)','ChatGPT-User':'ChatGPT-User/1.0 (+https://openai.com/bot)','GPTBot':'GPTBot/1.2 (+https://openai.com/gptbot)','PerplexityBot':'PerplexityBot/1.0 (+https://perplexity.ai/perplexitybot)','Claude-SearchBot':'Claude-SearchBot/1.0','ClaudeBot':'ClaudeBot/1.0'}
def fetch(url, agent='browser'):
    try:
        req=urllib.request.Request(url,headers={'User-Agent':AGENTS.get(agent,agent),'Accept':'*/*'})
        with urllib.request.urlopen(req,timeout=18) as r:
            return {'url':url,'final':r.url,'status':r.status,'headers':dict(r.headers.items()),'body':r.read().decode('utf-8','replace')}
    except urllib.error.HTTPError as e:
        return {'url':url,'final':e.url,'status':e.code,'headers':dict(e.headers.items()),'body':e.read(1000).decode('utf-8','replace')}
    except Exception as e:
        return {'url':url,'status':None,'error':str(e),'headers':{},'body':''}
def emit(k,v):
    print(k,json.dumps(v,ensure_ascii=False),flush=True)
class Parser(HTMLParser):
    def __init__(self):
        super().__init__();self.title='';self.h1=[];self.meta={};self.links=[];self.assets=[];self.schemas=[];self.css=0;self.tag='';self.buf='';self.text=[];self.ga=[];self.skip=False;self.img=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='meta': self.meta[a.get('name') or a.get('property') or '']=a.get('content','')
        if tag=='link':
            if a.get('rel')=='canonical':self.meta['canonical']=a.get('href')
            if a.get('rel')=='stylesheet':self.assets.append(a.get('href'))
        if tag=='a' and a.get('href'):self.links.append(a['href'])
        if tag=='img':self.img.append({k:a.get(k) for k in ['src','alt','width','height','loading']})
        if tag=='script' and a.get('src'):self.assets.append(a.get('src'))
        if tag in ['title','h1','style','script']:self.tag=tag;self.buf='';self.skip=tag=='script' and a.get('type')!='application/ld+json'
    def handle_data(self,data):
        if self.tag:self.buf+=data
        else:self.text.append(data.strip())
    def handle_endtag(self,tag):
        if tag!=self.tag:return
        if tag=='title':self.title=self.buf.strip()
        elif tag=='h1':self.h1.append(self.buf.strip())
        elif tag=='style':self.css+=len(self.buf)
        elif tag=='script':
            if not self.skip:
                try:self.schemas.append(json.loads(self.buf))
                except Exception as e:self.schemas.append({'invalid':str(e)})
            else:self.ga+=re.findall(r'G-[A-Z0-9]{6,}',self.buf)
        self.tag='';self.buf=''
def parse(r):
    p=Parser();p.feed(r['body']);return p
def audit(r):
    p=parse(r);h={k.lower():v for k,v in r['headers'].items()}
    schemas=[]
    for s in p.schemas:
        for n in s.get('@graph',[s]):
            schemas.append({k:n[k] for k in ['@type','@id','url','name','author','publisher','isPartOf','invalid'] if k in n})
    return {'url':r['url'],'status':r['status'],'final':r.get('final'),'error':r.get('error'),'content_type':h.get('content-type'),'x_robots_tag':h.get('x-robots-tag'),'title':p.title,'description':p.meta.get('description'),'robots':p.meta.get('robots'),'canonical':p.meta.get('canonical'),'site_name':p.meta.get('og:site_name'),'h1':p.h1,'internal_links':sorted(set(x for x in p.links if x.startswith('/') or x.startswith(BASE))),'schemas':schemas,'inline_css_bytes':p.css,'html_bytes':len(r['body'].encode()),'images':len(p.img),'images_missing_alt':sum(i['alt'] is None for i in p.img),'images_missing_dimensions':sum(not i['width'] or not i['height'] for i in p.img),'ga4':sorted(set(p.ga+re.findall(r'gtag/js\?id=(G-[A-Z0-9]+)',r['body']))),'bing_verification':bool(p.meta.get('msvalidate.01')),'google_verification':bool(p.meta.get('google-site-verification'))}
emit('TIME',datetime.now(timezone.utc).isoformat())
robots=fetch(BASE+'/robots.txt');emit('ROBOTS',{'status':robots['status'],'body':robots['body'][:5000],'error':robots.get('error')})
urls=set(); visited=set()
def sitemap(u):
    if u in visited:return
    visited.add(u);r=fetch(u)
    try:
        root=ET.fromstring(r['body']);entries=[]
        for el in root:
            loc=el.find('{*}loc')
            if loc is None:continue
            last=el.find('{*}lastmod')
            entries.append({'url':loc.text,'lastmod':last.text if last is not None else None})
        emit('SITEMAP',{'url':u,'status':r['status'],'type':root.tag,'entries':entries})
        if root.tag.endswith('sitemapindex'):
            for x in entries:sitemap(x['url'])
        else:urls.update(x['url'] for x in entries)
    except Exception as e:emit('SITEMAP_ERROR',{'url':u,'status':r['status'],'error':str(e),'fetch_error':r.get('error')})
sitemap(BASE+'/sitemap-index.xml')
targets=sorted(urls|{BASE+'/',BASE+'/home',BASE+'/about',BASE+'/contact',BASE+'/news',BASE+'/tips',BASE+'/journal',BASE+'/blog',BASE+'/search',BASE+'/tag/music',BASE+'/404-audit-not-found',BASE+'/articles/human-advantage-in-ai-era'})
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
    pages=list(pool.map(fetch,targets))
for r in pages:emit('PAGE',audit(r))
assets=set()
for r in pages:
    if r['status']==200:
        p=parse(r);assets.update(urllib.parse.urljoin(r['url'],a) for a in p.assets if a and (a.startswith('/') or a.startswith(BASE)))
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
    for r in pool.map(fetch,sorted(assets)):emit('ASSET',{'url':r['url'],'status':r['status'],'content_type':next((v for k,v in r['headers'].items() if k.lower()=='content-type'),None),'error':r.get('error')})
bot_targets=[BASE+'/',BASE+'/home',BASE+'/articles/human-advantage-in-ai-era']
def bot_test(pair):
    u,a=pair;r=fetch(u,a);return {'url':u,'agent':a,'status':r['status'],'title':parse(r).title,'error':r.get('error'),'x_robots_tag':next((v for k,v in r['headers'].items() if k.lower()=='x-robots-tag'),None)}
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
    for result in pool.map(bot_test,[(u,a) for u in bot_targets for a in AGENTS if a!='browser']):emit('BOT',result)
emit('LIMITATIONS','User-agent tests do not establish access from authentic verified crawler IP ranges; GSC indexing and CrUX field data require their own sources.')
