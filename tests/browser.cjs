// Run with Node and Playwright installed. No external web service is used.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const base = path.resolve(__dirname,'..');
const out = path.join(base,'test-output');
fs.mkdirSync(out,{recursive:true});
const server = http.createServer((req,res) => {
  const file = req.url === '/' ? 'index.html' : req.url.slice(1);
  if (!/^(index\.html|style\.css|mark\.svg|(app|physics|inverse|plots|worker)\.js)$/.test(file)) {
    res.writeHead(404).end(); return;
  }
  const mime={js:'text/javascript',svg:'image/svg+xml',css:'text/css',html:'text/html'};
  res.setHeader('Content-Type',mime[file.split('.').pop()]+'; charset=utf-8');
  res.end(fs.readFileSync(path.join(base,file)));
});
async function run() {
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port+'/';
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'chrome',headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1440,height:1050},locale:'ja-JP'});
    page.setDefaultTimeout(12000);
    const errors=[];
    page.on('pageerror',e=>{console.error(e);errors.push(e.message);});
    page.on('console',m=>{if(m.type()==='error')console.error(m.text());});
    const shot=async name=>page.screenshot({path:path.join(out,name+'.png'),fullPage:true});
    const text=id=>page.locator('#'+id).innerText();
    const status=async v=>page.locator('#status').getByText(v,{exact:true}).or(page.locator('#status').filter({hasText:v})).first().waitFor();
    await page.goto(url); await status('実行例');
    assert.equal(await text('rel'),'4.79%');
    await shot('desktop');
    for(const width of [1280,1024,961,960,800,760,561,560,390,320]) {
      await page.setViewportSize({width,height:850});
      await page.waitForTimeout(65);
      if([1280,800,390,320].includes(width))await shot('view-'+width);
      const overflow=await page.evaluate(()=>[...document.querySelectorAll('body,main,.panel,.form-row,.panel-head,.note-row,.numbers,.probe,.transport,.timeline,footer')].filter(n=>n.clientWidth&&n.scrollWidth-n.clientWidth>1).map(n=>[n.className,n.scrollWidth-n.clientWidth]));
      console.log(width,JSON.stringify(overflow));
      assert.deepEqual(overflow,[]);
    }
    if(process.argv.includes('--screens'))return;
    await page.setViewportSize({width:1280,height:940});
    await page.click('#pause');
    await page.click('[data-view=hist]');await shot('hist');
    await page.locator('#threshold').press('Home');
    assert.equal(await text('bVal'),'4.00');assert.equal(await text('areaVal'),'50.27');
    await page.locator('#threshold').press('End');
    assert.ok(Number(await text('bVal'))<.5);
    await page.setViewportSize({width:320,height:700});
    await shot('mobile-hist');
    assert.ok(await page.locator('#cutoff').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await page.setViewportSize({width:1280,height:940});
    await page.click('[data-view=angles]');await shot('angles');
    await page.click('[data-view=paths]');
    await page.click('#inspect');await page.click('#prev');
    await shot('detail');
    await page.click('#next');await page.keyboard.press('Escape');
    await page.click('#compare');await page.waitForSelector('#rows tr:nth-child(6)');
    assert.equal(await page.locator('#rows tr').count(),6);
    await shot('comparison');
    for (const method of ['物理制約付き NN','フーリエ特徴量 NN','RBF リッジ回帰','勾配ブースティング木','Firsov 反転（学習なし）']){
      await page.getByRole('button',{name:method,exact:true}).click();await status('完了');
      assert.match(await text('rel'),/^\d+\.\d\d%$/);
      await page.click('#inspect'); await page.keyboard.press('Escape');
    }
    await page.click('#reset');
    await page.fill('#count','1234');await page.selectOption('#field','power');
    await page.selectOption('#mode','paired');await page.selectOption('#method','physics');
    await page.click('#more');await page.selectOption('#energy','1.5');
    await page.fill('#noise','1.5');await page.fill('#seed','123');await page.selectOption('#sampling','stratified');
    await page.selectOption('#epochs','50');await page.click('#advanced .primary');
    await page.click('#launch');await status('散乱中');
    await page.waitForTimeout(1330);await page.click('#pause');const count=await text('counter');
    await shot('burst');
    await page.waitForTimeout(120);assert.equal(await text('counter'),count);
    await page.click('#pause');await page.click('#speed');await page.click('#speed');
    await status('学習中');await status('完了');
    assert.match(await text('iteration'),/50 \/ 50/);
    await page.click('#toggleFlow');await page.click('#plotMode');await shot('delta');
    await page.click('#save');
    for(const kind of ['events','history','potential','cross-section']) {
      const down=page.waitForEvent('download');
      await page.click('[data-save='+kind+']');
      const result=await down;
      const lines=fs.readFileSync(await result.path(),'utf8').split('\r\n');
      assert.equal(lines.length,{events:1235,history:52,potential:162,'cross-section':37}[kind]);
      assert(!lines.some(row=>/NaN|Infinity|undefined/.test(row)));
    }
    await page.keyboard.press('Escape');
    await page.click('#replay');await status('学習中');
    await page.click('#launch');await status('完了');
    await page.click('#expand');await page.keyboard.press('Escape');
    await page.click('#reset');await page.fill('#count','50000');
    await page.click('#launch');await status('散乱中');await page.click('#launch');await status('完了');
    await page.goto(url+'#count=10&method=direct&seed=9');await status('実行例');
    assert.match(await text('counter'),/10 \/ 10/);
    await page.setViewportSize({width:375,height:812});
    await page.click('#compare');await page.waitForSelector('#rows tr:nth-child(6)');
    await shot('mobile-comparison');
    await page.click('#more');await shot('mobile-advanced');await page.keyboard.press('Escape');
    await page.click('#reset');await page.click('#launch');await status('散乱中');
    await page.click('#launch');await status('完了');
    await page.click('#inspect');await page.click('#prev');await shot('mobile-detail');await page.keyboard.press('Escape');
    await page.click('#save');await page.keyboard.press('Escape');
    await page.click('#replay');await status('完了');
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto(pathToFileURL(path.join(base,'index.html')).href);await status('実行例');
    assert.equal(await text('rel'),'4.79%');
    assert.deepEqual(errors,[]);
    console.log('Browser checks passed');
  } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
