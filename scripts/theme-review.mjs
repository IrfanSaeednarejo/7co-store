import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../client/node_modules/playwright/index.mjs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const next = spawn(process.execPath, ['../node_modules/next/dist/bin/next','start','--port','3155'], {cwd:'client', stdio:'ignore', windowsHide:true, env:{...process.env,NEXT_PUBLIC_API_BASE_URL:'http://127.0.0.1:4999/api/v1'}});
let browser;
try {
  for (let i=0;i<80;i++) { try { await fetch('http://127.0.0.1:3155/track-order'); break; } catch { await delay(250); if(i===79) throw Error('Next did not start'); } }
  browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  const context=await browser.newContext({viewport:{width:390,height:844},colorScheme:'light',reducedMotion:'reduce'});
  await context.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
  const page=await context.newPage();
  await page.goto('http://127.0.0.1:3155/track-order',{waitUntil:'networkidle'});
  await page.locator('#store-appearance').waitFor();
  assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
  await page.locator('#store-appearance').selectOption('dark');
  assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
  await page.reload({waitUntil:'networkidle'});
  assert.equal(await page.locator('#store-appearance').inputValue(),'dark');
  const second=await context.newPage(); await second.goto('http://127.0.0.1:3155/admin/login',{waitUntil:'networkidle'});
  assert.equal(await second.locator('#admin-appearance').inputValue(),'dark');
  await page.locator('#store-appearance').selectOption('light');
  await second.waitForFunction(()=>document.documentElement.dataset.theme==='light');
  await second.locator('#admin-appearance').selectOption('system');
  await second.emulateMedia({colorScheme:'dark'});
  await second.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
  console.log('PASS: device default, selection, reload, storefront/admin persistence, cross-tab and system changes');
  for(const width of [320,390,768,1440]) for(const mode of ['light','dark']) for(const path of ['/','/catalog','/cart','/checkout','/track-order','/admin/login']) {
    const p=await context.newPage(); await p.setViewportSize({width,height:900}); await p.emulateMedia({colorScheme:mode});
    await p.addInitScript(mode=>localStorage.setItem('sevenco.theme.v1',mode),mode);
    await p.goto(`http://127.0.0.1:3155${path}`,{waitUntil:'load'});
    const overflow=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
    if(overflow) console.log('OVERFLOW',mode,width,path);
    if([320,1440].includes(width)&&['/','/checkout','/admin/login'].includes(path)) await p.screenshot({path:`docs/ui/screenshots/theme-${mode}-${width}-${path==='/'?'home':path.split('/').pop()}.png`,fullPage:true});
    if(width===390) {
      await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
      const violations=await p.evaluate(async()=> (await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})));
      console.log('AXE',mode,path,JSON.stringify(violations));
    }
    await p.close();
  }
  const noStorage=await browser.newPage({colorScheme:'light'});
  await noStorage.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}));
  await noStorage.goto('http://127.0.0.1:3155/track-order',{waitUntil:'networkidle'});
  await noStorage.locator('#store-appearance').selectOption('dark');
  assert.equal(await noStorage.locator('html').getAttribute('data-theme'),'dark');
  console.log('PASS: blocked storage still permits changes');
  const noJsContext=await browser.newContext({javaScriptEnabled:false,colorScheme:'light'});
  const noJs=await noJsContext.newPage();
  await noJs.goto('http://127.0.0.1:3155/track-order',{waitUntil:'load'});
  assert.equal(await noJs.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),'light');
  await noJsContext.close();
  const menu=await context.newPage(); await menu.setViewportSize({width:320,height:800});
  await menu.goto('http://127.0.0.1:3155/track-order',{waitUntil:'load'});
  await menu.getByRole('button',{name:'Open menu'}).click();
  await menu.locator('#nav-appearance').focus();
  assert.equal(await menu.evaluate(()=>document.activeElement?.id),'nav-appearance');
  await menu.locator('#nav-appearance').selectOption('light');
  assert.equal(await menu.locator('html').getAttribute('data-theme'),'light');
  await menu.keyboard.press('Escape');
  assert.equal(await menu.getByRole('button',{name:'Open menu'}).getAttribute('aria-expanded'),'false');
  console.log('PASS: no-JavaScript device fallback and keyboard-accessible mobile menu');

  await context.close();
} finally { if(browser) await browser.close(); next.kill(); }
