"""Headless screenshots of the viewer.
Usage: python tools/screenshot.py '[{"js":"__combine.tourStep(3)","wait":4000,"shot":"step4.png"}]'
Optional env: Q='?simclamp=0.5' (faster sim on slow renderers), CHROME=/path/to/chrome
"""
import asyncio, sys, json, os
from playwright.async_api import async_playwright
import pathlib
REPO=pathlib.Path(__file__).resolve().parent.parent
ROOT=str(REPO/'node_modules/three')+'/'
async def main():
    steps = json.loads(sys.argv[1])
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1280,'height':760})
        logs=[]
        pg.on('console', lambda m: logs.append(m.type+': '+m.text))
        pg.on('pageerror', lambda e: logs.append('PAGEERROR '+str(e)))
        async def route(r):
            u=r.request.url; rel=u.split('three@0.170.0/')[1]
            await r.fulfill(path=ROOT+rel, content_type='application/javascript')
        await pg.route('https://cdn.jsdelivr.net/**', route)
        await pg.goto((REPO/'dist/Rice_Combine_Explainer.html').as_uri()+(os.environ.get('Q','')))
        await pg.wait_for_timeout(2500)
        for i,st in enumerate(steps):
            if st.get('js'): await pg.evaluate(st['js'])
            await pg.wait_for_timeout(st.get('wait',2500))
            if st.get('shot'): await pg.screenshot(path=st['shot'])
            if st.get('print'): print(i, await pg.evaluate(st['print']))
        print('\n'.join(logs[:20]))
        await b.close()
asyncio.run(main())
