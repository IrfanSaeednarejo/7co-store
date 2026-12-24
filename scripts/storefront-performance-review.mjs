import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from '../client/node_modules/playwright/index.mjs';
const next=spawn(process.execPath,['../node_modules/next/dist/bin/next','start','--port','3135'],{cwd:'client',stdio:'ignore',windowsHide:true});let browser;
try{
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:3135/track-order');break}catch{await delay(250);if(i===79)throw Error('Next did not start')}}
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 for(const width of [390,1440]){const page=await browser.newPage({viewport:{width,height:900}});await page.addInitScript(()=>{window.__lab={lcp:0,cls:0};try{new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lab.lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__lab.cls+=e.value}).observe({type:'layout-shift',buffered:true})}catch{}});await page.goto('http://127.0.0.1:3135/',{waitUntil:'networkidle'});await page.waitForTimeout(1000);console.log(JSON.stringify({width,metrics:await page.evaluate(()=>({lcpMs:Math.round(window.__lab.lcp),layoutShiftSum:window.__lab.cls,domContentLoadedMs:Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd)})),note:'single local unthrottled sample, empty catalog, no INP'}));await page.close()}
}finally{if(browser)await browser.close();next.kill()}
