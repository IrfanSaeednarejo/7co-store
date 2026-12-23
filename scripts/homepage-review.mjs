import { chromium } from '../client/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser = await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try {
 for (const width of [320,375,390,768,1024,1440,1920]) {
  const page = await browser.newPage({viewport:{width,height:900}, reducedMotion:'reduce'});
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://localhost:3111/', {waitUntil:'networkidle'});
  await assert.equal(await page.locator('h1').innerText(), 'Find the watch for your day.');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true,`overflow ${width}`);
  assert.equal(await page.getByRole('link',{name:'Browse watches'}).getAttribute('href'),'/catalog');
  assert.deepEqual(errors,[]);
  await page.screenshot({path:`docs/ui/screenshots/homepage-${width}.png`,fullPage:true});
  console.log(`${width}: no horizontal overflow; CTA and page errors checked`);
  await page.close();
 }
} finally {await browser.close()}
