from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import functools,threading,os
from playwright.sync_api import sync_playwright
d=Path(__file__).parent.resolve()
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium', args=['--no-sandbox','--disable-dev-shm-usage'])
 for name in ['original','fixed']:
  with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=d/name)) as s:
   threading.Thread(target=s.serve_forever,daemon=True).start(); origin=f'http://127.0.0.1:{s.server_port}/'
   for w,motion in [(390,'no-preference'),(1280,'no-preference'),(390,'reduce')]:
    p=b.new_page(viewport={'width':w,'height':844},reduced_motion=motion)
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin) else r.abort())
    p.goto(origin+'?os=windows',wait_until='domcontentloaded')
    p.evaluate("()=>document.documentElement.dataset.os='windows'")
    row=p.locator('ol.steps[data-os-only=windows] li').nth(1)
    target=row.locator('.step-n')
    target.wait_for(state='attached')
    target.evaluate("""el=>{el.closest('ol').style.display='grid';const li=el.closest('li');li.classList.remove('motion-entered','motion-pending');
       if(!el.querySelector('.odo-s')) el.innerHTML='<span class="odo"><span class="odo-f">2</span><span class="odo-s" style="--n:3"><span>0</span><span>1</span><span>2</span></span></span>'; }""")
    # Freeze this row in the same no-motion-class state observed live.
    target.evaluate("""el=>{const li=el.closest('li');window.__qaObserver=new MutationObserver(()=>{if(li.classList.contains('motion-entered')||li.classList.contains('motion-pending'))li.classList.remove('motion-entered','motion-pending')});window.__qaObserver.observe(li,{attributes:true,attributeFilter:['class']});}""")
    row.scroll_into_view_if_needed()
    p.wait_for_timeout(250)
    visible=row.locator('.odo').evaluate("""o=>{const clip=o.getBoundingClientRect();return [...o.querySelectorAll('.odo-s > span')].find(e=>{const r=e.getBoundingClientRect();return Math.abs((r.top+r.bottom-clip.top-clip.bottom)/2)<3})?.textContent}""")
    assert visible==('2' if name=='fixed' or motion=='reduce' else '0'),(name,w,motion,visible)
    if w==390 and motion=='no-preference':row.screenshot(path=d/f'Agenteeq-krok-{name}.png')
    print(name,w,motion,visible,flush=True)
    p.close()
   s.shutdown()
 b.close()
