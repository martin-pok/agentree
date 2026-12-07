from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import functools,threading,os,json
from playwright.sync_api import sync_playwright
d=Path(__file__).parent.resolve()
class H(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=d/'fixed')) as s:
 threading.Thread(target=s.serve_forever,daemon=True).start(); origin=f'http://127.0.0.1:{s.server_port}/'
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path='/tmp/chromium', args=['--no-sandbox','--disable-dev-shm-usage'])
  for lang,osname,mode in [('cs','mac','success'),('en','windows','success'),('cs','windows','fail'),('en','mac','fail')]:
   c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce')
   api='https://api.github.com/repos/martin-pok/agentree/releases?per_page=20'
   queued=[]
   def onroute(r):
    if r.request.url.startswith(origin):r.continue_()
    elif r.request.url==api:queued.append(r)
    else:r.abort()
   c.route('**/*',onroute); p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)))
   p.goto(origin+('en.html' if lang=='en' else ''))
   p.locator(f'[data-os-choice={osname}]').first.tap()
   link=p.locator(f'[data-preview-{osname}]'); marker=link.locator('[data-preview-fallback]')
   link.scroll_into_view_if_needed()
   assert marker.is_visible() and link.get_attribute('data-preview-version')=='0.46.60'
   assert '0.46.60' in link.get_attribute('href')
   for _ in range(25):
    if queued:break
    p.wait_for_timeout(100)
   assert len(queued)==1
   if mode=='success':
    if lang=='cs':p.screenshot(path=d/'Agenteeq-preview-zalozni.png')
    queued[0].fulfill(status=200,content_type='application/json',headers={'Access-Control-Allow-Origin':'*'},path=str(d/'releases.json'))
    marker.wait_for(state='detached')
    assert link.get_attribute('data-preview-version')=='0.47.6'
    assert '0.47.6' in link.get_attribute('href')
    assert '0.47.6' in link.locator('..').locator('[data-preview-notes]').get_attribute('href')
    if lang=='cs':p.screenshot(path=d/'Agenteeq-preview-overene.png')
   else:
    queued[0].fulfill(status=503,content_type='application/json',headers={'Access-Control-Allow-Origin':'*'},body='{}')
    p.wait_for_timeout(250)
    assert marker.is_visible() and link.get_attribute('data-preview-version')=='0.46.60'
    assert '0.46.60' in link.locator('..').locator('[data-preview-notes]').get_attribute('href')
   assert not err,err
   print(lang,osname,mode,'PASS',flush=True)
   c.close()
  b.close()
