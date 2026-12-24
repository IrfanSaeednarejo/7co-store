import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {setTimeout as delay} from "node:timers/promises";
import {mkdir} from "node:fs/promises";
import {chromium} from "../client/node_modules/playwright/index.mjs";
import assert from "node:assert/strict";
import sharp from "sharp";
let mode="populated";
const categories=[{name:"Dress watches",slug:"dress-watches"},{name:"Sport watches",slug:"sport-watches"},{name:"Classic watches",slug:"classic-watches"},{name:"Everyday watches",slug:"everyday-watches"},{name:"Leather straps",slug:"leather-straps"}];
const api=createServer((req,res)=>{
 res.setHeader("Content-Type","application/json"); const url=new URL(req.url,"http://localhost");
 if(url.pathname.endsWith("/categories")){
  if(mode==="error"){res.writeHead(503);return res.end("{}");}
  const data=mode==="empty"?[]:mode==="long"?[{name:"Extraordinary".repeat(18),slug:"long-category"}]:categories;
  return res.end(JSON.stringify({data}));
 }
 if(url.pathname.endsWith("/products"))return res.end(JSON.stringify({data:[],meta:{page:1,pageSize:6,totalPages:0,totalItems:0}}));
 return res.end(JSON.stringify({data:[]}));
});
await new Promise(r=>api.listen(4140,"127.0.0.1",r));
const app=spawn(process.execPath,["../node_modules/next/dist/bin/next","start","--port","3140"],{cwd:"client",env:{...process.env,NEXT_PUBLIC_API_BASE_URL:"http://127.0.0.1:4140/api/v1"},stdio:"ignore",windowsHide:true});
let browser;
try{
 for(let i=0;i<80;i++){try{await fetch("http://127.0.0.1:3140/");break}catch{await delay(250);if(i===79)throw Error("Next failed to start");}}
 browser=await chromium.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:true});
 await mkdir("cook/stills/categories-r01",{recursive:true});
 for(const width of [1440,768,375,320]){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://127.0.0.1:3140/",{waitUntil:"networkidle"});
  const section=page.getByRole("region",{name:"Browse by category"});
  await section.waitFor();
  const link=section.getByRole("link",{name:"Dress watches"});
  assert.equal(await link.getAttribute("href"),"/catalog?category=dress-watches");
  assert.equal(await section.getByRole("link").count(),5);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow ${width}`);
  await link.focus();
  assert(await link.evaluate(el=>el===document.activeElement));
  const outline=await link.evaluate(el=>getComputedStyle(el).outlineStyle);
  assert.notEqual(outline,"none");
  await link.hover();
  assert.equal(await link.locator("svg").evaluate(el=>getComputedStyle(el).transform),"none");
  if(width===375){
   await page.addScriptTag({path:"node_modules/axe-core/axe.min.js"});
   const audit=await section.evaluate(async el=>window.axe.run(el,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}}));
   console.log("AXE",JSON.stringify({violations:audit.violations.map(v=>v.id),incomplete:audit.incomplete.map(v=>v.id)}));
   assert.deepEqual(audit.violations,[]);
  }
  await page.evaluate(()=>document.activeElement?.blur());await page.mouse.move(0,0);
  const box=await section.evaluate(el=>{const b=el.getBoundingClientRect();return {top:Math.round(b.top+scrollY),height:Math.floor(b.height),width:Math.floor(b.width)}});
  const shot=await page.screenshot({fullPage:true});
  await sharp(shot).extract({left:0,top:box.top,width:box.width,height:box.height}).png().toFile(`cook/stills/categories-r01/categories-${width}.png`);
  assert.deepEqual(errors,[]);
  await page.close();
 }
 for(const state of ["empty","error","long"]){
  mode=state;const page=await browser.newPage({viewport:{width:320,height:900},reducedMotion:"reduce"});
  await page.goto("http://127.0.0.1:3140/",{waitUntil:"networkidle"});
  const section=page.getByRole("region",{name:"Browse by category"});
  if(state==="empty")assert.equal(await section.count(),0);
  if(state==="error"){
   assert(await section.getByText("Categories couldn’t load",{exact:true}).isVisible());
   mode="populated";
   await section.getByRole("button",{name:"Try again"}).click();
   await section.getByRole("link",{name:"Dress watches"}).waitFor();
  }
  if(state==="long")assert.equal(await section.getByRole("link").count(),1);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow ${state}`);
  await page.close();
 }
 console.log("PASS: links, focus, reduced motion, retry, empty/error/long-name states and responsive overflow.");
} finally{if(browser)await browser.close();app.kill();await new Promise(r=>api.close(r));}

