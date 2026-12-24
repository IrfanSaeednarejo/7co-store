import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from '../client/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const next=spawn(process.execPath,['../node_modules/next/dist/bin/next','start','--port','3140'],{cwd:'client',stdio:'ignore',windowsHide:true});let browser;
try{for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:3140/compare');break}catch{await delay(250);if(i===79)throw Error('Next did not start')}}
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 for(const width of [1440,768,375])for(const theme of ['light','dark']){const page=await browser.newPage({viewport:{width,height:900},colorScheme:theme,reducedMotion:'reduce'});await page.addInitScript(value=>localStorage.setItem('sevenco.theme.v1',value),theme);await page.goto('http://127.0.0.1:3140/compare',{waitUntil:'networkidle'});const footer=page.getByRole('contentinfo');assert.equal(await footer.getByText('Monday – Friday').count(),2);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.screenshot({path:`docs/ui/screenshots/footer-redesign/${width}-${theme}.png`,fullPage:true});await page.close()}
 console.log('PASS: final screenshots and punctuation at all six combinations.');
}finally{if(browser)await browser.close();next.kill()}
