import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from '../client/node_modules/playwright/index.mjs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),axe=require.resolve('axe-core/axe.min.js');
const next=spawn(process.execPath,['../node_modules/next/dist/bin/next','start','--port','3134'],{cwd:'client',stdio:'ignore',windowsHide:true});let browser;
try{
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:3134/compare');break}catch{await delay(250);if(i===79)throw Error('Next did not start')}}
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const id='0123456789abcdef01234567';
 for(const path of ['/','/catalog','/compare','/cart','/checkout','/track-order','/not-a-real-page']){
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  if(path==='/cart'||path==='/checkout')await page.addInitScript(({id})=>localStorage.setItem('sevenco.cart.v1',JSON.stringify([{productId:id,slug:'synthetic-watch',pricePaisa:1000000,quantity:1}])),{id});
  await page.route('**/api/cart/verify',route=>route.fulfill({json:{data:[{id,slug:'synthetic-watch',state:'ready',name:'Synthetic Watch',pricePaisa:1000000,available:true,quantityLimit:2,image:null}]}}));
  await page.route('**/api/delivery-pricing',route=>route.fulfill({json:{data:{currency:'PKR',deliveryFeePaisa:25000,supportedCountry:'Pakistan',taxInclusive:true,revision:1}}}));
  await page.goto(`http://127.0.0.1:3134${path}`,{waitUntil:'networkidle'});if(path==='/cart'||path==='/checkout')await page.getByText('Synthetic Watch',{exact:false}).first().waitFor();
  await page.addScriptTag({path:axe});const result=await page.evaluate(async()=>await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}}));
  console.log(JSON.stringify({path,violations:result.violations.map(v=>({id:v.id,impact:v.impact,help:v.help,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),incomplete:result.incomplete.length}));await page.close();
 }
}finally{if(browser)await browser.close();next.kill()}
