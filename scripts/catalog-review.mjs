import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../client/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
let mode='success';
const api=createServer((req,res)=>{res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Content-Type','application/json');const url=new URL(req.url,'http://localhost');if(mode==='error'){res.writeHead(503);return res.end('{}')};let data=[];if(url.pathname.endsWith('/categories'))data=[{name:'Synthetic category',slug:'synthetic-category'}];if(url.pathname.endsWith('/brands'))data=[{name:'Synthetic brand',slug:'synthetic-brand'}];if(url.pathname.endsWith('/products')){data=mode==='empty'?[]:Array.from({length:6},(_,i)=>({name:`Synthetic watch ${i+1}`,slug:`synthetic-watch-${i+1}`,pricePaisa:1000000+i*10000,currency:'PKR',image:null,available:i!==1}));return res.end(JSON.stringify({data,meta:{page:Number(url.searchParams.get('page')||1),pageSize:12,totalPages:mode==='empty'?0:2,totalItems:mode==='empty'?0:18}}))}res.end(JSON.stringify({data}));});
await new Promise(resolve=>api.listen(4124,'127.0.0.1',resolve));
const next=spawn(process.execPath,['../node_modules/next/dist/bin/next','start','--port','3124'],{cwd:'client',env:{...process.env,NEXT_PUBLIC_API_BASE_URL:'http://127.0.0.1:4124/api/v1'},stdio:'ignore',windowsHide:true});let browser;
try {
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:3124/catalog');break}catch{await delay(500);if(i===79)throw Error('Next did not start')}}
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 for(const width of [320,375,390,768,1024,1440,1920]){const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:3124/catalog',{waitUntil:'networkidle'});assert.equal(await page.getByRole('heading',{name:'Watches',exact:true}).count(),1);assert.equal(await page.getByText('18 watches').count(),1);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`overflow ${width}`);assert.deepEqual(errors,[]);await page.screenshot({path:`docs/ui/screenshots/catalog-${width}.png`,fullPage:true});await page.close();}
 const page=await browser.newPage({viewport:{width:390,height:844}});page.on('console',m=>console.log('CONSOLE',m.type(),m.text()));page.on('pageerror',e=>console.log('PAGE ERROR',e.message));page.on('requestfailed',r=>console.log('FAILED',r.url(),r.failure()?.errorText));await page.goto('http://127.0.0.1:3124/catalog',{waitUntil:'networkidle'});page.on('pageerror',e=>console.log('PAGE ERROR:',e.message)); page.on('requestfailed',r=>console.log('REQUEST FAILED:',r.url(),r.failure()?.errorText)); await page.waitForTimeout(2000); const trigger=page.getByRole('button',{name:'Filters',exact:true});await trigger.click();const dialog=page.getByRole('dialog');console.log('dialog',await page.locator('dialog').first().evaluate(e=>({open:e.open,display:getComputedStyle(e).display}))); assert.equal(await dialog.isVisible(),true);await page.keyboard.press('Escape'); assert.equal(await trigger.evaluate(e=>document.activeElement===e),true); await trigger.click(); await dialog.getByLabel('Category').selectOption('synthetic-category');await dialog.getByRole('button',{name:'Apply filters'}).click();await page.waitForURL('**/catalog?*category=synthetic-category*');assert.equal(await dialog.isVisible(),false);await page.goBack({waitUntil:'networkidle'});await page.getByRole('searchbox',{name:'Search watches'}).fill('example');await page.getByRole('button',{name:'Search',exact:true}).click();await page.waitForURL('**/catalog?*q=example*'); await page.getByLabel('Sort by').selectOption('price-asc'); await page.waitForURL('**/catalog?*sort=price-asc*');
 mode='empty';await page.goto('http://127.0.0.1:3124/catalog',{waitUntil:'networkidle'});assert.equal(await page.getByText('No watches found').count(),1);mode='error';await page.reload({waitUntil:'networkidle'});assert.equal(await page.getByText('Catalog temporarily unavailable').count(),1);console.log('PASS: seven widths, synthetic results and empty/error states; mobile category apply, history, and search URL.');
}finally{if(browser)await browser.close();next.kill();api.close()}







