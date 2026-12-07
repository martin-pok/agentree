import os
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit

ORIGIN = os.getenv('AGENTEEQ_QA_ORIGIN', 'https://agentree-fawn.vercel.app')
paths=('/', '/en', '/instalace', '/en/install', '/soukromi', '/en/privacy')
def patches(p,text):
    if p.rstrip('/') in {s.rstrip('/') for s in paths}:
        return text.replace('<main id="obsah"', '<main id="obsah" tabindex="-1"',1)
    if p=='/lp.js':
        return text.replace('if(!link||event.defaultPrevented', "if(!link||link.matches('.skip')||event.defaultPrevented",1)
    if p=='/lp.css':
        return text.replace('#obsah { scroll-margin-top: 0; }','#obsah { scroll-margin-top: 96px; }',1)
    return text
with sync_playwright() as pw:
    executable=os.getenv('CHROMIUM')
    b=pw.chromium.launch(executable_path=executable, args=['--no-sandbox','--disable-dev-shm-usage'])
    for fixed in (False,True):
        for width in (390,1280):
            for path in (paths if fixed else paths[:4]):
                c=b.new_context(viewport={'width':width,'height':844},reduced_motion='reduce')
                if fixed:
                    def intercept(route):
                        p=urlsplit(route.request.url).path
                        if p.rstrip('/') not in {s.rstrip('/') for s in paths} and p not in ('/lp.js','/lp.css'):
                            return route.continue_()
                        r=route.fetch(timeout=20000)
                        txt=r.text()
                        out=patches(p,txt)
                        assert out!=txt,(p,'candidate anchor not found in served bytes')
                        route.fulfill(response=r,body=out)
                    c.route(ORIGIN+'/**',intercept)
                p=c.new_page()
                p.goto(ORIGIN+path,wait_until='load',timeout=45000)
                p.keyboard.press('Tab')
                assert p.locator('.skip:focus').count()==1,(path,width)
                p.keyboard.press('Enter')
                assert p.evaluate('location.hash')=='#obsah'
                if fixed:
                    assert p.locator('main#obsah:focus').count()==1,(path,width)
                    if width==390 and path=='/':
                        p.screenshot(path='Agenteeq-skip-fix.png')
                    p.keyboard.press('Tab')
                    assert p.evaluate("!!document.activeElement.closest('main')"), (path,width)
                else:
                    assert p.locator('.skip:focus').count()==1,(path,width)
                    p.keyboard.press('Tab')
                    assert p.locator('.nav .brand:focus').count()==1,(path,width)
                    if width==390 and path=='/':
                        p.screenshot(path='Agenteeq-skip-before.png')
                print('FIXED' if fixed else 'REPRO', width, path, flush=True)
                c.close()
    b.close()
