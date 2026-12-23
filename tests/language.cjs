// Run bilingual UI regression tests with the same local server as browser.cjs.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {pathToFileURL}=require('node:url');

module.exports = async function checkLanguages(browser, url, out) {
  const context=await browser.newContext({viewport:{width:1440,height:1000},locale:'en-US'});
  const page=await context.newPage();
  const errors=[];
  page.setDefaultTimeout(12000);
  page.on('pageerror',error=>errors.push(error.message));
  // Detect accidental resimulation, including runs that happen to reproduce the same result.
  let workers=0;
  page.on('worker',()=>workers++);
  const lang=async value=>page.click('[data-lang='+value+']');
  const text=id=>page.locator('#'+id).innerText();
  const status=value=>page.locator('#status').filter({hasText:value}).waitFor();
  const screenshot=name=>page.screenshot({path:path.join(out,'lang-'+name+'.png'),fullPage:true});
  const profile=async()=>{
    const done=page.waitForEvent('download');
    await page.click('#saveProfile');
    return fs.readFileSync(await (await done).path(),'utf8');
  };
  const checkEnglish=async()=>{
    const leaks=await page.evaluate(()=>{
      const found=[];
      const ja=/[\u3040-\u30ff\u4e00-\u9fff]/;
      for(const el of document.querySelectorAll('body *:not([data-lang])')){
        if(!el.getClientRects().length)continue;
        for(const node of el.childNodes)
          if(node.nodeType===Node.TEXT_NODE&&ja.test(node.data))found.push(node.data);
        for(const attr of ['aria-label','title','data-label'])
          if(ja.test(el.getAttribute(attr)))found.push(el.getAttribute(attr));
      }
      return found;
    });
    assert.deepEqual(leaks,[]);
  };
  const checkWidth=async()=>{
    const overflow=await page.evaluate(()=>[...document.querySelectorAll(
      'body,main,.nav,nav,.panel,.form-row,.panel-head,.note-row,.numbers,.probe,.transport,.timeline,footer,.radius-control,#profileTable,.profile-note,dialog[open],#stats,.training-view,.stage,.chamber .switch'
    )].filter(n=>n.clientWidth&&n.scrollWidth-n.clientWidth>1).map(n=>[n.id||n.className||n.tagName,n.scrollWidth-n.clientWidth]));
    assert.deepEqual(overflow,[],'Overflow at '+page.viewportSize().width+' px '+JSON.stringify(overflow));
  };
  const readState=()=>page.evaluate(()=>[
    ...['field','method','mode','count','epoch','impact','threshold','resultRadius'].map(id=>document.getElementById(id).value),
    ...['rel','rmse','angleRmse','lossNow','trueU','estimatedU','finalDifference','areaVal','bVal'].map(id=>document.getElementById(id).textContent),
    ...Array.from(document.querySelectorAll('#rows tr td:not(:first-child)'),el=>el.textContent)
  ]);
  try {
    await page.goto(url);
    await status('実行例');
    const before=await readState(), initialWorkers=workers;
    await lang('en');await status('Example');
    assert.deepEqual(await readState(),before);
    assert.equal(workers,initialWorkers);
    assert.equal(await page.getAttribute('html','lang'),'en');
    assert.equal(await page.getAttribute('[data-lang=en]','aria-pressed'),'true');
    assert.match(await page.title(),/Inverse Scattering/);
    assert.equal(await text('trueU'),'0.507188');
    assert.equal(await text('estimatedU'),'0.538312');
    await checkEnglish();
    await page.click('#pause');
    await page.click('#profileTable summary');
    await page.click('#compare');await page.waitForSelector('#rows tr:nth-child(6)');
    await checkEnglish();
    await screenshot('desktop');
    for(const width of [1280,1161,1024,961,960,831,800,761,760,620,601,561,560,440,431,430,390,381,375,350,320]){
      await page.setViewportSize({width,height:858});
      await page.waitForTimeout(60);
      if([961,761,561,390,320].includes(width))await screenshot(width);
      await checkWidth();
    }
    for(const id of ['help','more','inspect','save']){
      await page.click('#'+id);
      await checkEnglish();await checkWidth();
      await page.locator('dialog[open]').screenshot({path:path.join(out,'lang-'+id+'.png')});
      await page.keyboard.press('Escape');
    }
    // Canvas text is invisible to the DOM checks above.
    await page.locator('#beam').evaluate(canvas=>{
      const ctx=canvas.getContext('2d'), draw=ctx.fillText.bind(ctx);
      window.beamLabels=[];
      ctx.fillText=(text,...args)=>{window.beamLabels.push(text);draw(text,...args);};
    });
    const labels=()=>page.evaluate(()=>window.beamLabels.splice(0));
    await page.click('[data-view=hist]');
    await page.locator('#threshold').press('ArrowRight');
    await page.locator('#radiusSlider').press('ArrowRight');
    await page.click('#plotMode');
    await checkWidth();await checkEnglish();
    await screenshot('histogram');
    assert.ok((await labels()).includes('Particles'));
    const englishCSV=await profile();
    const compared=await readState(), comparisonWorkers=workers;
    await lang('ja');await status('完了');
    assert.equal(await text('plotMode'),'曲線に戻る');
    assert.ok((await labels()).includes('粒子数（発）'));
    assert.equal(await profile(),englishCSV);
    assert.equal(await page.getAttribute('html','lang'),'ja');
    assert.equal(await page.getAttribute('[data-lang=ja]','aria-pressed'),'true');
    assert.deepEqual(await readState(),compared);
    await lang('en');
    assert.equal(await text('plotMode'),'Show curves');
    assert.equal(await page.getAttribute('[data-view=hist]','aria-pressed'),'true');
    assert.equal(await page.locator('#profileTable').evaluate(el=>el.open),true);
    assert.deepEqual(await readState(),compared);
    assert.equal(workers,comparisonWorkers);
    await page.click('[data-view=angles]');await checkEnglish();
    assert.ok((await labels()).includes('Scattering angle χ'));
    await screenshot('deflection');
    await page.setViewportSize({width:1280,height:920});
    await page.locator('#epoch').press('ArrowLeft');
    await status('Paused');
    const paused=await readState();
    await lang('ja');await status('一時停止');
    await lang('en');await status('Paused');
    assert.deepEqual(await readState(),paused);
    assert.equal(workers,comparisonWorkers);
    await page.locator('#epoch').press('End');
    for(const method of ['physics','fourier','ridge','boost','direct','mlp']){
      const name=await page.locator('#method option[value='+method+']').textContent();
      await page.getByRole('button',{name,exact:true}).click();
      await status('Complete');
      assert.ok((await text('finalCondition')).includes(name));
      await page.click('#inspect');await checkEnglish();await checkWidth();
      await page.keyboard.press('Escape');
    }
    await page.click('#reset');
    await page.fill('#count','4321');
    await page.selectOption('#mode','paired');
    await page.click('#launch');await status('Scattering');
    await page.click('#pause');
    const counter=await text('counter'), scattered=await readState(), scatterWorkers=workers;
    await lang('ja');await status('散乱中');
    await lang('en');await status('Scattering');
    assert.equal(await text('counter'),counter);
    assert.deepEqual(await readState(),scattered);
    assert.equal(workers,scatterWorkers);
    await page.click('#pause');await status('Training');
    await lang('ja');await status('学習中');
    await lang('en');await status('Training');
    assert.equal(workers,scatterWorkers);
    await page.click('#launch');await status('Complete');
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text;}}}));
    await page.click('#share');
    const link=await page.evaluate(()=>window.copied);
    assert.match(link,/lang=en/);assert.match(link,/count=4321/);assert.match(link,/mode=paired/);
    await page.goto(url+'#lang=ja&count=10&method=direct');await status('実行例');
    assert.match(await text('counter'),/10 \/ 10/);
    await lang('en');assert.match(page.url(),/count=10/);
    await page.reload();await status('Example');
    assert.match(await text('counter'),/10 \/ 10/);
    await lang('ja');
    await page.goto(link);await status('Example');
    assert.equal(await page.inputValue('#count'),'4321');
    assert.equal(await page.inputValue('#mode'),'paired');
    await lang('en');
    const fresh=await context.newPage();
    await fresh.goto(url);await fresh.waitForSelector('html[lang=en] #finalResult');
    await fresh.close();
    await page.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw new Error('Storage is blocked');}});});
    await page.reload();await status('Example');
    await lang('ja');await status('実行例');
    await lang('en');await status('Example');
    const fileURL=pathToFileURL(path.resolve(__dirname,'..','index.html')).href;
    await page.goto(fileURL+'#lang=en');await status('Example');
    assert.equal(await text('estimatedU'),'0.538312');
    await page.locator('[data-lang=ja]').press('Enter');await status('実行例');
    assert.equal(await text('estimatedU'),'0.538312');
    assert.deepEqual(errors,[]);
    console.log('Language checks passed');
  } finally { await context.close(); }
};
