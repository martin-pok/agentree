from playwright.sync_api import sync_playwright
from pathlib import Path
import sys
d=Path(__file__).parent.resolve()
url=sys.argv[1]
label=sys.argv[2]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium', args=['--no-sandbox','--disable-dev-shm-usage'])
 for name,w,h in [('iPhone',320,568),('iPhone',390,844),('iPad',768,1024),('iPhone',844,390)]:
   ua=f'Mozilla/5.0 ({name}; CPU {"iPhone " if name=="iPhone" else ""}OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
   p=b.new_page(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True,reduced_motion='reduce',user_agent=ua)
   releases=d/'agenteeq-releases.json'
   if releases.exists() and releases.stat().st_size>100:
     p.route('https://api.github.com/repos/martin-pok/agentree/releases?per_page=20',lambda route:route.fulfill(status=200,content_type='application/json',headers={'Access-Control-Allow-Origin':'*'},path=str(releases)))
   errors=[];p.on('pageerror',lambda x:errors.append(str(x)))
   resp=p.goto(url,wait_until='load',timeout=20000)
   assert resp.ok,resp.status
   menu=p.locator('[data-mobile-menu-toggle]')
   if menu.is_visible():
     menu.tap()
     assert menu.get_attribute('aria-expanded')=='true'
     p.locator('[data-mobile-menu-close]').wait_for()
     p.keyboard.press('Escape')
     assert menu.get_attribute('aria-expanded')=='false'
     assert menu.evaluate('el=>document.activeElement===el')
     print('menu',w,h,'PASS',flush=True)
   assert p.locator('a[data-stahnout=mac-arm64]').first.is_visible()
   assert p.locator('html').get_attribute('data-os')=='mac'
   pt=p.locator('[data-os-choice=windows]').first
   pt.tap()
   assert p.locator('html').get_attribute('data-os')=='windows'
   assert p.locator('a[data-stahnout=windows-x64]').first.is_visible()
   p.locator('[data-os-choice=mac]').first.tap()
   assert p.locator('a[data-stahnout=mac-arm64]').first.is_visible()
   if label=='after':
     assert p.locator('html').get_attribute('data-mobile-device')=='true'
     assert p.locator('.mobile-device-note').is_visible()
     assert not p.locator('.desktop-tour').is_visible()
     p.locator('.mobile-tour').tap()
     p.wait_for_function("() => location.hash==='#prohlidka'")
   p.locator('#vyzkouset').scroll_into_view_if_needed()
   p.wait_for_timeout(650)
   assert not errors,errors
   screenshot=d/f'Agenteeq-{label}-{w}x{h}-download.png'
   p.evaluate('document.querySelector("#vyzkouset").scrollIntoView()');p.screenshot(path=screenshot)
   p.evaluate("window.scrollTo(0,0)")
   p.screenshot(path=d/f'Agenteeq-{label}-{w}x{h}-hero.png')
   st=p.evaluate("""() => ({doc:document.documentElement.scrollWidth,vw:innerWidth,preview:document.querySelector('[data-preview-mac]').dataset.previewVersion,platform:document.documentElement.dataset.os, material:document.documentElement.hasAttribute('data-site-robots'), primary:document.querySelector('a[data-stahnout=mac-arm64]').href})""")
   assert st["doc"]==st["vw"]
   print(w,h,st,flush=True)
   p.close()
 b.close()
