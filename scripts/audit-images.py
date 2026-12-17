import urllib.request,urllib.parse, concurrent.futures, json
from html.parser import HTMLParser
from PIL import Image
from io import BytesIO
BASE='https://kore.phileschoco.workers.dev'
routes=['/','/home','/journal','/tips','/articles/human-advantage-in-ai-era','/articles/finding-value-in-different-worlds','/articles/dynamic-filter-url-dom']
class P(HTMLParser):
    def __init__(self):super().__init__();self.img=[];self.scripts=[]
    def handle_starttag(self,t,a):
        a=dict(a)
        if t=='img':self.img.append(a)
        if t=='script' and a.get('src'):self.scripts.append(a['src'])
def fetch(url):
    req=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0 (compatible; KORE site quality audit)'})
    with urllib.request.urlopen(req,timeout=20) as r:return r.read()
def emit(k,v):print(k,json.dumps(v,ensure_ascii=False),flush=True)
images=set()
for route in routes:
    try:
        html=fetch(BASE+route).decode();p=P();p.feed(html)
        emit('PAGE',{'route':route,'html_bytes':len(html.encode()),'scripts':p.scripts,'images':[{k:i.get(k) for k in ['src','alt','width','height','loading','class']} for i in p.img]})
        images.update(urllib.parse.urljoin(BASE+route,i['src']) for i in p.img if i.get('src'))
    except Exception as e:emit('PAGE_ERROR',{'route':route,'error':str(e)})
def inspect(u):
    try:
        im=Image.open(BytesIO(fetch(u)));return {'url':u,'width':im.width,'height':im.height,'format':im.format}
    except Exception as e:return {'url':u,'error':str(e)}
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as p:
    for result in p.map(inspect,sorted(images)):emit('IMAGE',result)
