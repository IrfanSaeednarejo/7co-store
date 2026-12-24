import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../client/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
let mode = 'populated';
const items = [{name:'Synthetic watch',slug:'synthetic-watch',pricePaisa:1000000,currency:'PKR',available:true,image:{secureUrl:'https://res.cloudinary.com/test/image/upload/sample.jpg',alt:'Synthetic watch photograph',width:600,height:750}},{name:'Another synthetic watch',slug:'another-watch',pricePaisa:2200000,currency:'PKR',available:false,image:null}];
const api = createServer((req,res) => {
 res.setHeader('Access-Control-Allow-Origin','*'); res.setHeader('Content-Type','application/json');
 if (mode === 'error') {res.writeHead(503);res.end('{}');return;}
 const path = new URL(req.url,'http://localhost').pathname;
 const data = mode === 'empty' ? [] : path.endsWith('/products') ? items : path.endsWith('/categories') ? [{name:'Synthetic category',slug:'synthetic-category'}] : [];
 res.end(JSON.stringify(path.endsWith('/products') ? {data,meta:{page:1,pageSize:6,totalPages:data.length?1:0,totalItems:data.length}} : {data}));
});
await new Promise(resolve=>api.listen(4124,'127.0.0.1',resolve));
const next=spawn(process.execPath,['../node_modules/next/dist/bin/next','start','--port','3123'],{cwd:'client',env:{...process.env,NEXT_PUBLIC_API_BASE_URL:'http://127.0.0.1:4124/api/v1'},stdio:'ignore',windowsHide:true});
let browser;
try {
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:3123/');break;}catch{await delay(500);if(i===79)throw Error('Next did not start')}}
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 for (const width of [390,1440]) {
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
  await page.route('**/_next/image?**', route=>route.fulfill({status:503,body:'unavailable'}));
  await page.goto('http://127.0.0.1:3123/',{waitUntil:'networkidle'});
  assert.equal(await page.getByRole('heading',{name:'Synthetic watch',exact:true}).count(),1);
  assert.equal(await page.getByRole('link',{name:/Synthetic category/}).getAttribute('href'),'/catalog?category=synthetic-category');
  assert.equal(await page.getByRole('link',{name:'Compare watches'}).getAttribute('href'),'/compare');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.getByText('Product image unavailable',{exact:true}).waitFor(); assert.equal(await page.getByText('Image unavailable',{exact:true}).count(),2); assert.equal(await page.getByRole('img',{name:'Synthetic watch photograph'}).count(),0); assert.equal(await page.getByRole('link',{name:'Synthetic watch',exact:true}).first().getAttribute('href'),'/products/synthetic-watch'); console.log('PASS hero image fallback at',width);
  await page.keyboard.press('Tab'); assert.ok(await page.evaluate(()=>document.activeElement!==document.body));
  await page.screenshot({path:`docs/ui/screenshots/homepage-broken-after-${width}.png`,fullPage:true});
  await page.goto('http://127.0.0.1:3123/catalog',{waitUntil:'networkidle'}); await page.getByText('Synthetic watch',{exact:true}).waitFor(); assert.equal(await page.getByText('Image unavailable',{exact:true}).count(),2); await page.close();
 }
 mode='error'; const page=await browser.newPage(); await page.goto('http://127.0.0.1:3123/',{waitUntil:'networkidle'});
 assert.equal(await page.getByText('Watches couldn’t load').count(),1); assert.equal(await page.getByText('Categories couldn’t load').count(),1); assert.equal(await page.getByRole('button',{name:/try again/i}).count(),2);
 mode='empty'; await page.getByRole('button',{name:'Try again'}).first().click(); await page.getByText('Watches will appear here as they’re published.').waitFor(); assert.equal(await page.getByText('Watches will appear here as they’re published.').count(),1); assert.equal(await page.getByRole('heading',{name:'Browse by category'}).count(),0);
 console.log('PASS: synthetic populated desktop/mobile, links, image alt, reduced motion, keyboard entry, empty and error states.');
} finally {if(browser)await browser.close();next.kill();api.close();}







