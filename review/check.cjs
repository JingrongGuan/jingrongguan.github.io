// Offline smoke, link and viewport checks. Optional dependencies: Chrome and Playwright.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL,fileURLToPath}=require('node:url');
const assert=require('node:assert/strict');
const site=path.resolve(__dirname,'../site');
const files=fs.readdirSync(site).filter(f=>f.endsWith('.html')).sort();
const chrome=process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
(async()=>{
  const browser=await chromium.launch({executablePath:chrome,headless:true,args:['--disable-background-networking','--disable-component-update','--no-default-browser-check','--disable-sync']});
  try {
    const ctx=await browser.newContext({offline:true,serviceWorkers:'block',colorScheme:'light',viewport:{width:1320,height:860}});
    const errors=new Set(),externals=new Set(),attempts=new Set(),local=new Set();
    await ctx.route(/^https?:/,route=>{attempts.add(route.request().url());return route.abort()});
    // Keep the user's clipboard intact. Capture only the text passed to the API.
    await ctx.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.testCopy=t;}}}));
    const page=await ctx.newPage();
    page.setDefaultTimeout(3500);
    page.on('pageerror',e=>errors.add(e.message));
    page.on('console',m=>{if(m.type()==='error') errors.add(m.text())});
    const resize=(width,height=860)=>page.setViewportSize({width,height});
    const go=pathName=>page.goto(pathToFileURL(path.join(site,pathName+'.html')).href);
    const shot=(name,fullPage=true)=>page.screenshot({path:path.resolve(__dirname,name+'.png'),fullPage,animations:'disabled'});
    const present=async sel=>page.locator(sel).waitFor({state:'visible'});
    const widths=[1320,1024,835,821,820,768,560,390,320];
    console.log('Testing', files.length, 'local pages with Chrome',browser.version());
    for(const f of files){
      const slug=f.slice(0,-5);
      await resize(widths[0]);
      await go(slug);
      if(errors.size>0)throw Error([...errors].slice(0,3).join('\n'));
      const data=await page.evaluate(()=>({
        badImages:[...document.images].filter(i=>i.loading!=='lazy'&&!i.naturalWidth).length,
        ids:[...document.querySelectorAll('[id]')].map(el=>el.id),
        refs:[...document.querySelectorAll('[href],[src]')].map(el=>el.href||el.src),
        lang:document.documentElement.lang, h1:document.querySelectorAll('main h1').length,
        headings:document.querySelector('main h1')?.innerText,svg:document.querySelectorAll('.geometry').length,
        footer:document.querySelectorAll('.site-footer .social a').length,
        updated:/Last updated/.test(document.querySelector('.site-footer')?.innerText||'')
      }));
      assert.equal(data.footer,4,'Footer icons '+f);assert(data.updated,'Footer date '+f);
      if(slug==='index'){assert.equal(data.headings,'Jingrong Guan');}
      assert.equal(data.badImages,0,f);
      assert.equal(data.lang,'en');assert.equal(data.h1,1,f);
      assert.equal(data.ids.length,new Set(data.ids).size,f);
      if(slug==='research')assert.equal(data.svg,1,f);
      if(slug==='paper')assert.equal(data.svg,1,f);
      for(const ref of data.refs){
        const u=new URL(ref);
        if(u.protocol==='file:'){
          const target=fileURLToPath(u);
          local.add(target);
          assert(target.startsWith(site+path.sep)&&fs.existsSync(target),'Broken or private link '+f+' '+ref);
          if(u.hash)assert(path.basename(target)===f?data.ids.includes(u.hash.slice(1)):fs.readFileSync(target,'utf8').includes(`id="${u.hash.slice(1)}"`),f+' '+u.hash);
        }else{
          assert(['https:','mailto:'].includes(u.protocol),ref);
          externals.add(ref);
        }
      }
      if(['index','research','notes','experience','misc','paper','404','linear-algebra'].includes(slug))await shot(slug==='index'?'home':slug);
      for(const w of widths){
        await resize(w,w<=560?844:860);
        const state=await page.evaluate(()=>{
          const el=document.documentElement, profile=document.querySelector('.profile'), main=document.querySelector('main');
          const outside=[...document.querySelectorAll('main *, .profile *, .top *')].filter(e=> e.getBoundingClientRect().right>innerWidth+1 && !e.closest('dialog,.g-stage,.photo,.viz-board,.ex-stage,#strip')).map(e=>e.nodeName+'.'+e.className).slice(0,3);
          const clash=(innerWidth>820 && profile) ? (()=>{const o=(profile.parentElement.querySelector(':scope > :not(.profile)')||main).getBoundingClientRect();return [...profile.querySelectorAll('a,strong')].some(a=>{const r=a.getBoundingClientRect();return r.left<o.right+5&&r.right>o.left-5&&r.top<o.bottom&&r.bottom>o.top;});})() : false;
          return {overflow:el.scrollWidth-innerWidth,clash,outside};
        });
        if(state.overflow>0||state.clash||state.outside.length)errors.add(f+' '+w+' '+JSON.stringify(state));
        if(w===390&&['index','research','experience','paper'].includes(slug))await shot((slug==='index'?'home':slug)+'-mobile');
      }
    }
    console.log('Visited '+(files.length*widths.length)+' viewports. Linked '+local.size+' local resources, '+externals.size+' external or email destinations.');
    if(errors.size)console.log('layout/console findings:',[...errors].slice(0,10));
    await resize(1320);await go('index');
    assert.equal(await page.locator('.profile .social a').count(),4);
    assert.equal(await page.locator('.profile .social a[href^="mailto:"]').count(),1);
    assert.equal(await page.locator('.selected [data-dialog=cite]').count(),1);
    { const n=await page.locator('#news-list > li').count(); assert.equal(await page.locator('.news-toggle').count(),0); assert.equal(await page.evaluate(()=>document.getElementById('news-list').classList.contains('scrolls')), n>5, 'The news list scrolls only when it has more than five items'); }
    await page.hover('.picture');await page.waitForTimeout(390);await shot('bunny',false);
    await page.click('#theme');
    assert.equal(await page.getAttribute('html','data-theme'),'dark');
    await page.click('#nav a[href^="research."]');
    await present('#strip svg');
    assert.equal(await page.getAttribute('html','data-theme'),'dark');
    await shot('research-dark');
    await page.click('[data-dialog=cite]');await present('#cite');
    await page.click('#copy');
    assert.equal(await page.textContent('#copy span'),'Copied');
    assert.equal((await page.evaluate(()=>window.testCopy)).trim(),fs.readFileSync(path.join(site,'assets/guan2026online.bib'),'utf8').replace(/\r/g,'').trim());
    await page.keyboard.press('Escape');assert(!await page.isVisible('#cite'));
    await page.click('#theme');await page.reload();
    assert.equal(await page.getAttribute('html','data-theme'),'light');
    assert.equal(await page.locator('.visual-caption').count(),0,'No demo caption under the thumbnail');
    { const still=await page.innerHTML('#strip'); await page.hover('.visual'); await page.waitForTimeout(400); assert.notEqual(await page.innerHTML('#strip'),still,'Thumbnail animates on hover'); }
    await page.click('.visual');
    // the explainer: manifold, two tangent planes, the flow of the algorithm; each button plays its own version from the start
    await present('#explainer svg.geometry');await page.waitForFunction(()=>!!window.__explainer);
    { const c=await page.evaluate(()=>window.__explainer.check());assert(c.retract<1e-9&&c.avgFirst<1e-12&&c.cStart<1e-12,'R and R^-1 agree; x~1 = x1; a batch starts at its first iterate'); }
    assert.equal(await page.locator('.refs li').count(),2,'References: the paper and Tripuraneni et al.');
    assert.deepEqual(await page.evaluate(()=>window.__explainer.kept),{NOL:[3,8,10],OL:10},'Batches start at m^2: non-overlapping keeps C3, C8, C10');
    { const g=await page.evaluate(()=>window.__explainer.gap);assert(g.NOL>0&&g.NOL<0.6&&g.OL>0&&g.OL<0.6,'The example estimate lands near Sigma'); }
    await page.locator('#explainer').scrollIntoViewIfNeeded();await page.waitForFunction(()=>window.__explainer.playing,null,{timeout:4000});
    await page.waitForTimeout(1500);assert(await page.evaluate(()=>window.__explainer.t)>0.8,'It plays when it comes into view');
    await page.click('[data-variant="OL"]');assert(await page.evaluate(()=>window.__explainer.t)<0.5,'Overlapping starts from the beginning');assert.equal(await page.evaluate(()=>window.__explainer.kind),'OL');
    assert.equal(await page.getAttribute('[data-variant="OL"]','aria-pressed'),'true');assert.equal(await page.getAttribute('[data-variant="NOL"]','aria-pressed'),'false');
    await page.waitForTimeout(900);await page.click('[data-variant="NOL"]');assert(await page.evaluate(()=>window.__explainer.t)<0.5,'Non-overlapping starts from the beginning too');
    await page.click('.ex-pause');assert.equal(await page.evaluate(()=>window.__explainer.playing),false);assert.equal(await page.getAttribute('.ex-pause','aria-label'),'Play');
    await page.locator('.ex-seek').fill('500');assert(Math.abs(await page.evaluate(()=>window.__explainer.t/window.__explainer.END)-0.5)<0.01,'The progress bar seeks');assert.equal(await page.locator('.ex-time').count(),0,'No time on the progress bar');
    // the flow lights up with the run: at the start only x0; mid-way x1, C1 and x~1; at the end the n column
    await page.evaluate(()=>window.__explainer.seek(9));
    assert(await page.locator('#explainer .geom-math').count()>20,'Maths labels set in the TeX face');
    await page.evaluate(()=>window.__explainer.seek(window.__explainer.END));assert.equal(await page.getAttribute('.ex-pause','aria-label'),'Replay');assert.equal(await page.inputValue('.ex-seek'),'1000');
    // the result plots: still, with one movable line per figure
    assert.equal(await page.locator('.plotfig').count(),2);assert.equal(await page.locator('.plotfig svg.plot').count(),6);await page.click('.plotfig >> nth=0 >> .plot-cell >> nth=1');assert.equal(await page.locator('.plot-cell.zoomed').count(),1,'A click enlarges a plot');assert(await page.evaluate(()=>[...document.querySelectorAll('.plot-cell')].some(c=>c.getAnimations().length>0)),'The enlarging is animated');await page.click('.plot-cell.zoomed');assert.equal(await page.locator('.plot-cell.zoomed').count(),0,'Another click puts it back');
    const readN=async i=>(await page.locator('.plot-read >> nth='+i).textContent()).match(/n = ([\d,]+)/)[1];
    const n0=await readN(1);await page.focus('.plotfig >> nth=1');await page.keyboard.press('End');assert.equal(await readN(1),'300,000','End moves the line to the last n');
    await page.keyboard.press('Home');assert.equal(await readN(1),'100');assert.notEqual(n0,'100');
    { const b=await page.locator('.plotfig >> nth=0').locator('svg.plot').first().boundingBox();await page.mouse.move(b.x+b.width*0.2,b.y+b.height/2);assert.notEqual(await readN(0),'300,000','Hover moves the line'); }
    assert.match(await page.textContent('.plot-read >> nth=1'),/Interval coverage.*Interval length.*Region coverage/);
    assert.match(await page.textContent('.plotfig >> nth=0'),/slope −1\/8/);const e1=await page.textContent('.plot-read >> nth=0');await page.click('.c-pick [data-c="5"]');assert.equal(await page.getAttribute('.c-pick [data-c="5"]','aria-pressed'),'true');assert.equal(await page.inputValue('.c-range'),'2');assert.notEqual(await page.textContent('.plot-read >> nth=0'),e1,'c changes the curves');await page.click('.c-pick [data-c="1"]');
    await go('misc');
    assert.equal(await page.locator('.g-place').count(),9);
    assert.deepEqual(await page.$$eval('.g-place h3',hs=>hs.map(x=>x.textContent)),['Atlanta','Berkeley','Chicago','Dalian','Evanston','Lake Geneva','Madison','Shanghai','Other places']);
    assert.equal(await page.locator('.atlas-list a').count(),9);
    assert.equal(await page.textContent('.atlas h2'),'Photo Gallery');assert.equal(await page.locator('.g-head').count(),0);
    const mark=()=>page.evaluate(()=>getComputedStyle(document.querySelector('.atlas-list a .atlas-mark')).opacity);
    assert.equal(await mark(),'0');await page.hover('.atlas-list a >> nth=0');await page.waitForTimeout(800);assert.equal(await mark(),'1','Signature watermark on hover');
    await page.mouse.move(5,5);assert.equal(await page.locator('.g-slide').count(),61);assert.match(await page.getAttribute('#place-atlanta .g-slide >> nth=0','href'),/#photo-9$/,'Slideshow opens with the ranked best photo');
    assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.atlas-list a .atlas-mark')).fontFamily.includes('Great Vibes')),true);
    const berkeley=page.locator('#place-berkeley');await berkeley.scrollIntoViewIfNeeded();await page.waitForTimeout(800);
        const atOf=id=>page.evaluate(i=>document.querySelector('#place-'+i+' .g-show').dataset.at,id);
    await berkeley.hover();
    await berkeley.locator('.next').click();assert.equal(await atOf('berkeley'),'2');
    await berkeley.locator('.prev').click();await berkeley.locator('.prev').click();assert.equal(await atOf('berkeley'),'8','Wraps to the last photo');
    await berkeley.locator('.g-dots button >> nth=2').click();assert.equal(await atOf('berkeley'),'3');
    assert.equal(await page.locator('#place-berkeley .g-slide.active').count(),1);
    await page.mouse.move(5,5);const dalian=page.locator('#place-dalian');await dalian.scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>document.querySelector('#place-dalian .g-show').dataset.at==='2',null,{timeout:7000});
    await dalian.hover();const held=await atOf('dalian');await page.waitForTimeout(4600);
    assert.equal(await atOf('dalian'),held,'Autoplay pauses on hover');
    const bunnyRise=()=>page.evaluate(()=>{const b=document.querySelector('#place-chicago .g-bunny').getBoundingClientRect(),t=document.querySelector('#place-chicago .g-stage').getBoundingClientRect();return t.top-b.top;});
    await page.locator('#place-chicago').scrollIntoViewIfNeeded();await page.mouse.move(5,5);await page.waitForTimeout(700);const low=await bunnyRise();
    await page.hover('#place-chicago .g-stage');await page.waitForTimeout(700);assert((await bunnyRise())>low+20,'Rabbit rises on hover');
    assert.equal(await page.locator('.g-mark').count(),0,'No script watermark on the photos');    assert.equal(await page.locator('.g-dog').count(),9);assert.deepEqual(await page.$$eval('.g-bunny',x=>x.map(e=>e.closest('.g-place').id)),['place-chicago','place-evanston','place-lake-geneva','place-madison','place-other']);
    await page.click('#place-chicago .g-all');await present('.pl-grid >> nth=0');
    assert.match(await page.textContent('main h1'),/Chicago/);assert.equal(await page.locator('.pl-grid .photo').count(),7);
    await page.click('#photo-7');await present('#lightbox');
    assert.match(await page.textContent('#lb-place'),/Chicago/);assert.match(await page.textContent('#lb-count'),/Photo 7 of 7/);assert.equal(await page.textContent('#lb-date'),'October 24, 2026');assert.equal(await page.locator('.pl-date').count(),2);
    assert(await page.evaluate(()=>document.querySelector('#lb-view img').naturalWidth>0),'Real photo loads in the viewer');
    await page.keyboard.press('ArrowRight');assert.match(await page.textContent('#lb-count'),/Photo 1 of 7/);
    await page.keyboard.press('Escape');assert(!await page.isVisible('#lightbox'));
    await go('gallery-other');await page.click('.pl-grid .photo >> nth=0');assert.match(await page.textContent('#lb-place'),/Changbai Mountain, Jilin, China/);assert.equal(await page.textContent('#lb-date'),'');assert.deepEqual(await page.$$eval('.pl-date',x=>x.map(e=>e.firstChild.textContent)),['Changbai Mountain','Liangshan','Milwaukee','San Francisco','Weihai']);assert.equal(await page.locator('text=Date to be added').count(),0);assert.equal(await page.locator('#lb-caption').count(),0);await page.keyboard.press('Escape');
    await go('research');assert.equal(await page.locator('.authors a').count(),3);assert.equal(await page.getAttribute('.paper-tools a:has-text("DOI")','href'),'https://doi.org/10.48550/arXiv.2610.33419');assert.equal(await page.locator('.back-top').count(),0);
    await go('misc');
    await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(150);assert(!await page.evaluate(()=>document.querySelector('.float-top').classList.contains('show')));
    await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));await page.waitForFunction(()=>document.querySelector('.float-top').classList.contains('show'));
    await go('paper');
    assert.equal(await page.getAttribute('#nav a[href="uploads/Jingrong_Guan_CV.pdf"]','target'),'_blank','CV opens the PDF');
    await resize(390,718);await page.click('#toggle');await present('#nav');
    assert.equal(await page.locator('#nav a[href^="notes."]').count(),0,'Notes hidden for now');
    await page.click('#nav a[href^="misc."]');await present('.page-misc main');assert(!await page.isVisible('#nav'));
    await page.evaluate(()=>scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
    await page.waitForFunction(()=>document.querySelector('.float-top').classList.contains('show'));
    await page.click('.float-top');await page.waitForFunction(()=>scrollY<3);
    await page.click('#toggle');await present('#nav a[href$=".pdf"]');
    await page.keyboard.press('Escape');assert(!await page.isVisible('#nav'));
    await go('404');await page.click('main .primary');await present('.bio');
    await go('research');await page.click('[data-dialog=cite]');await present('#cite');
    await shot('citation-mobile',false);
    await resize(320,568);
    const panelFits=()=>page.evaluate(()=>{
      const dialog=document.querySelector('dialog[open]');
      return dialog.scrollWidth<=dialog.clientWidth+1 && dialog.getBoundingClientRect().right<=innerWidth;
    });
    assert(await panelFits(),'Narrow citation panel');
    await page.evaluate(()=>{
      navigator.clipboard.writeText=async()=>{throw Error('Denied')};
      document.execCommand=()=>false;
    });
    await page.click('#copy');
    assert.match(await page.innerText('#copy-help'),/Ctrl\+C/);
    assert.equal(await page.evaluate(()=>getSelection().toString()),await page.textContent('#bib'));
    await page.keyboard.press('Escape');
    await page.click('#toggle');await present('#nav a[href$=".pdf"]');
    await page.keyboard.press('Escape');await go('index');
    assert.equal(await page.locator('.bio strong').count(),3);
    await page.hover('.name');
    const expected=files.map(f=>path.join(site,f)).filter(f=>!f.endsWith('404.html'));
    assert(expected.every(f=>local.has(f)),'Orphaned page');
    for(const resource of fs.readdirSync(path.join(site,'assets'))) {
      assert(['doodles.png','favicon.ico','favicon.svg','favicon-light.png','favicon-dark.png','apple-touch-icon.png','portrait.jpg','explainer.js','results.js','site.js','site.css','guan2026online.bib','great-vibes.woff2','great-vibes-OFL.txt','tex-math-italic.woff2','tex-main.woff2','tex-cal.woff2','tex-ams.woff2','goatcounter.js','tex-fonts-LICENSE.txt','cohort-2026.jpg','gallery'].includes(resource),'Unexpected asset '+resource);
    }
    assert.equal(attempts.size,0,[...attempts].join(', '));assert.equal(errors.size,0,[...errors].slice(0,8).join('\n'));
    console.log('OK: offline, links, layout, menu, theme, dialogs, BibTeX payload, one-figure illustration, hover thumbnail, photo gallery, 404. Zero network attempts.');
  }finally{await browser.close()}
})().catch(err=>{console.error(err.toString().slice(0,1150),err.stack.split('\n').filter(l=>l.includes('check.cjs')).slice(-1));process.exitCode=1});
