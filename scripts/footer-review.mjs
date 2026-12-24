import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from '../client/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const next=spawn(process.execPath,['../node_modules/next/dist/bin/next','start','--port','3131'],{cwd:'client',stdio:'ignore',windowsHide:true});let browser;
try{
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:3131/track-order');break}catch{await delay(250);if(i===79)throw Error('Next did not start')}}
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 for(const width of [320,375,390,768,1024,1440,1920]){const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:3131/track-order',{waitUntil:'networkidle'});const footer=page.getByRole('contentinfo');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`overflow ${width}`);for(const [name,href] of [['Sevenco Store','/'],['Watches','/catalog'],['Cart','/cart'],['Track order','/track-order']]){const link=footer.getByRole('link',{name,exact:true});assert.equal(await link.getAttribute('href'),href);const box=await link.boundingBox();assert.ok(box.height>=44)}assert.deepEqual(errors,[]);await footer.screenshot({path:`docs/ui/screenshots/footer-${width}.png`});await page.close()}
 const page=await browser.newPage({viewport:{width:390,height:844}});await page.goto('http://127.0.0.1:3131/track-order',{waitUntil:'networkidle'});const link=page.getByRole('contentinfo').getByRole('link',{name:'Watches'});await link.focus();assert.equal(await link.evaluate(e=>document.activeElement===e),true);await page.keyboard.press('Enter');await page.waitForURL('**/catalog');await page.goto('http://127.0.0.1:3131/admin/login',{waitUntil:'networkidle'});assert.equal(await page.getByRole('contentinfo').count(),0);console.log('PASS: seven widths, four destinations, target heights, keyboard navigation and admin footer exclusion.');
}finally{if(browser)await browser.close();next.kill()}
