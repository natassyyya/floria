"""Uji antarmuka Floria. Set FLORIA_URL untuk menguji URL produksi."""
import csv
import io
import json
import os
import statistics
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
os.chdir(ROOT)
DATA = json.loads(Path('data/happiness.json').read_text(encoding='utf-8'))
SIZES = [(1920,1080),(1440,960),(1366,768),(768,1024),(430,932),(390,844),(360,800)]
errors = []

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def get_url():
    if os.getenv("FLORIA_URL"):
        return os.environ["FLORIA_URL"]
    server = ThreadingHTTPServer(('127.0.0.1',0), Handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    return 'http://127.0.0.1:'+str(server.server_port)

def verify(page, year, region):
    country_rows = [r for r in DATA if r['year']==year and (not region or r['region']==region)]
    scores = [r['score'] for r in country_rows]
    values = page.locator('.stat strong').all_text_contents()
    assert abs(float(values[0].replace(',','.'))-statistics.mean(scores)) <= .000501
    assert values[1] == max(country_rows,key=lambda r:r['score'])['country']
    assert int(values[2]) == len(scores)
    assert values[3] == min(country_rows,key=lambda r:r['score'])['country']
    series = page.evaluate("""() => [...document.querySelectorAll('canvas')].map(c=>{
      const chart=Chart.getChart(c);
      return [chart.config.type, chart.data.datasets[0].data, chart.width, chart.height]
    })""")
    assert [c[0] for c in series]==['bar','line','pie','bar']
    assert all(c[2]>0 and c[3]>0 for c in series)
    assert series[0][1]==sorted(scores,reverse=True)[:10]
    assert len(series[1][1])==12
    assert page.evaluate("""() => {
        const trend=Chart.getChart('trend');
        const radii=trend.data.datasets[0].pointRadius;
        return trend.data.labels[radii.indexOf(Math.max(...radii))];
    }""")==year
    for y,mean in enumerate(series[1][1],2014):
        expected=statistics.mean(r['score'] for r in DATA if r['year']==y and (not region or r['region']==region))
        assert abs(mean-expected)<1e-9
    world = [r for r in DATA if r['year']==year]
    groups = [[r['score'] for r in world if r['region']==name] for name in {r['region'] for r in world}]
    assert series[2][1] == sorted(map(len,groups),reverse=True)
    assert max(abs(a-b) for a,b in zip(series[3][1],sorted(map(statistics.mean,groups),reverse=True)))<1e-9
    assert page.locator('tbody tr').count()==min(10,len(scores))
    if region:
        assert page.locator('#legend [aria-pressed=true]').inner_text().startswith(region)
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert page.evaluate("""() => [...document.querySelectorAll('.stat')].every(card=>{
       const img=card.querySelector('img').getBoundingClientRect()
       return [...card.querySelectorAll('h3,strong,.change')].every(el=>{
         const r=document.createRange();r.selectNodeContents(el);
         return [...r.getClientRects()].every(t=>t.right<=img.left+3||t.bottom<=img.top+3||t.top>=img.bottom-3)
       })
    })"""), (year,region,values,'ilustrasi dan teks berdekatan')

def download(page, selector):
    with page.expect_download() as pending:
        page.locator(selector).click()
    return pending.value.path().read_bytes()

def exercises(page, width):
    if width > 1050:
        page.click('#collapse')
        assert page.locator('body.compact').count()
        page.click('#collapse')
    else:
        page.click('#menu')
        page.keyboard.press('Escape')
        assert page.locator('body.open').count()==0
    for target in ('analisis','negara','tentang','dashboard'):
        if width<=1050:
            page.click('#menu')
        page.click('nav a[href="#'+target+'"]')
        page.wait_for_function("target=>location.hash==='#'+target",arg=target)
        page.wait_for_timeout(70)
        assert page.locator('body.open').count()==0
        assert page.locator('#'+target).bounding_box()['y']<page.viewport_size['height']
    assert json.loads(download(page,'.primary'))==DATA
    for i in ('top','trend','pie','areas'):
        canvas=page.locator('#'+i)
        canvas.scroll_into_view_if_needed()
        point=canvas.evaluate("""c=>{
            const chart=Chart.getChart(c);
            const {x,y}=chart.getDatasetMeta(0).data[0].getCenterPoint();
            return {x:Math.round(x),y:Math.round(y)};
        }""")
        canvas.hover(position=point)
        page.wait_for_function("id=>Chart.getChart(id).tooltip.opacity>0", arg=i)
        image=download(page,'#'+i+'-card button.png')
        assert image[:8]==b'\x89PNG\r\n\x1a\n' and len(image)>12000
        assert int.from_bytes(image[16:20],'big')==1100
    page.click('#pages [aria-label="Halaman berikutnya"]')
    assert page.locator('tbody tr:first-child td:first-child').inner_text()=='11'
    page.click('#pages [aria-label="Halaman sebelumnya"]')
    for key in ['country','region','score','year','rank']:
        button=page.locator('[data-key="'+key+'"]')
        button.click()
        assert button.locator('..').get_attribute('aria-sort')=='ascending'
        if key=='score':
            assert page.locator('tbody tr:first-child td:nth-child(2)').inner_text()=='Afganistan'
        button.click()
        assert button.locator('..').get_attribute('aria-sort')=='descending'
    page.fill('#search','iNdonEsia')
    assert page.locator('tbody tr').count()==1
    page.fill('#search','xyzxyz')
    assert page.is_visible('#empty') and page.is_disabled('#csv')
    page.click('#clear')
    page.select_option('#year','2024')
    page.select_option('#region','Asia')
    page.fill('#search','a')
    rows=list(csv.reader(io.StringIO(download(page,'#csv').decode('utf-8-sig'))))
    expected=[r for r in DATA if r['region']=='Asia' and r['year']==2024 and 'a' in r['country'].lower()]
    assert len(rows)==len(expected)+1 and len(expected)>10
    assert [r[1] for r in rows[1:]]==[r['country'] for r in reversed(expected)]
    page.fill('#search','')
    page.click('#legend button[aria-pressed=true]')
    assert page.input_value('#region')==''
    page.select_option('#year','2025')
    print('Interaksi dan unduhan lulus',width,flush=True)

def main():
    url=get_url()
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
        for w,h in SIZES:
            page=browser.new_page(viewport={'width':w,'height':h},reduced_motion='reduce',accept_downloads=True)
            page.set_default_timeout(6000)
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
            page.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
            page.goto(url)
            page.wait_for_selector('.stat')
            page.wait_for_timeout(400)
            verify(page,2025,'')
            print('Tampilan lulus', w,flush=True)
            if w in (1440,390):
                name='desktop' if w==1440 else 'mobile'
                if os.getenv('CAPTURE'):
                    page.screenshot(path=f'screenshots/{name}.png',full_page=True)
                exercises(page,w)
            if w in (1440,360):
                for year in range(2014,2026):
                    page.select_option('#year',str(year))
                    for option in page.locator('#region option').all():
                        region=option.get_attribute('value')
                        page.select_option('#region',region)
                        verify(page,year,region)
                print('Semua 84 kombinasi lulus',w,flush=True)
            page.close()
        browser.close()
    assert not errors,errors
    print("Tidak ada galat konsol, halaman, atau respons HTTP.")

if __name__=='__main__':
    main()
