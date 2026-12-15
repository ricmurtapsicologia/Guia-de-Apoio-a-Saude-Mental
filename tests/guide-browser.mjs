import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';
const root=process.env.GUIDE_URL || 'http://127.0.0.1:8766/';
const h=fs.readFileSync('index.html','utf8');
assert.match(h,/name="guide-release" content="2\.2\.0"/);
assert.doesNotMatch(h,/<script\s+src=|<link[^>]+rel="stylesheet"|ric-analytics\.js|innerHTML/);
assert.match(h,/href="tel:192"/); assert.match(h,/href="tel:188"/);
assert.match(h,/viewBox="0 0 37 37"/);
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 for(const width of [320,375,768,1280]){
  const context=await browser.newContext({viewport:{width,height:900}});
  const page=await context.newPage(); const errors=[],external=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('request',r=>{if(!r.url().startsWith(root)&&!r.url().startsWith('data:'))external.push(r.url())});
  await page.goto(root);
  assert.equal(await page.locator('meta[name="guide-release"]').getAttribute('content'),'2.2.0');
  assert.equal(await page.locator('h1').count(),1);
  assert.equal(await page.locator('.topic').count(),10);
  assert.equal(await page.locator('.trail').count(),4);
  assert.equal(await page.locator('#qrcode svg').count(),1);
  assert.ok(await page.getByRole('link',{name:'Urgência',exact:true}).isVisible());
  assert.equal(await page.locator('a[href*="Inicio-de-Jornada-Terapeutica"]').count(),0);
  assert.equal(await page.locator('.topic-depth').count(),10);
  assert.equal(await page.locator('.resource-disclosure').count(),3);
  assert.equal(await page.locator('.resource-disclosure[open]').count(),0);
  await page.locator('.resource-disclosure summary').first().click();
  assert.ok(await page.locator('.resource-disclosure').first().evaluate(e=>e.open));
  await page.locator('.resource-disclosure summary').first().click();
  if(width<=640){
   const symmetry=await page.evaluate(()=>{
    const sections=[...document.querySelectorAll('.hero-card,.notice-card,.crisis-card,.section-shell,.contact-card')].map(e=>e.getBoundingClientRect());
    const nav=[...document.querySelectorAll('.nav-links a')].map(e=>e.getBoundingClientRect());
    const contacts=[...document.querySelectorAll('.contact-actions .btn')].map(e=>e.getBoundingClientRect());
    return {sections:sections.every(r=>Math.abs(r.left-sections[0].left)<=1 && Math.abs(r.right-sections[0].right)<=1),nav:nav.length===4&&nav.every(r=>Math.abs(r.width-nav[0].width)<=1&&Math.abs(r.top-nav[0].top)<=1),contact:contacts.length===2&&Math.abs(contacts[0].width-contacts[1].width)<=1};
   });
   assert.deepEqual(symmetry,{sections:true,nav:true,contact:true});
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'overflow '+width);
  assert.ok(await page.evaluate(()=>[...document.querySelectorAll('a[href^="#"]')].every(a=>document.getElementById(a.getAttribute('href').slice(1)))));
  for(const state of ['ok','alerta','mal']){
   await page.locator('[data-state="'+state+'"]').click();
   assert.equal(await page.locator('[data-state="'+state+'"]').getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('[data-state][aria-pressed="true"]').count(),1);
   assert.equal(await page.locator('#checkinResult a').getAttribute('href'),{ok:'#pratica',alerta:'#trilhas',mal:'#apoio-imediato'}[state]);
  }
  await page.locator('.trail summary').first().click();
  assert.ok(await page.locator('.trail').first().evaluate(e=>e.open));
  await page.locator('.topic summary').first().click();
  assert.ok(await page.locator('.topic').first().evaluate(e=>e.open));
  await page.evaluate(()=>{Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.__shared=data.url}})});
  await page.locator('#shareBtn').click();
  await page.waitForFunction(()=>document.getElementById('shareStatus').textContent.includes('solicitado'));
  assert.equal(await page.evaluate(()=>window.__shared),'https://ricmurtapsicologia.github.io/Guia-de-Apoio-a-Saude-Mental/');
  assert.deepEqual(errors,[]);
  assert.deepEqual(external,[]);
  assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
  console.log('BROWSER_PASS',width,'external requests',external.length);
  await context.close();
 }
 const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:375,height:800}});
 const page=await context.newPage(); await page.goto(root);
 assert.ok(await page.locator('noscript').isVisible());
 assert.ok(await page.locator('a[href="tel:192"]').isVisible());
 assert.ok(await page.locator('#qrcode svg').isVisible());
 await page.locator('.trail summary').first().click();
 assert.ok(await page.locator('.trail').first().getAttribute('open')!==null);
 await context.close();
 console.log('NO_JS_FALLBACK_PASS');
}finally{await browser.close()}
