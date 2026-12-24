import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {setTimeout as delay} from "node:timers/promises";
import {mkdir} from "node:fs/promises";
import {chromium} from "../client/node_modules/playwright/index.mjs";
import assert from "node:assert/strict";
import sharp from "sharp";
const api=createServer((req,res)=>{
 res.setHeader("Content-Type","application/json");const url=new URL(req.url,"http://localhost");
 if(url.pathname.endsWith("/products"))return res.end(JSON.stringify({data:[],meta:{page:1,pageSize:6,totalPages:0,totalItems:0}}));
 return res.end(JSON.stringify({data:[]}));
});
await new Promise(r=>api.listen(4140,"127.0.0.1",r));
const app=spawn(process.execPath,["../node_modules/next/dist/bin/next","start","--port","3140"],{cwd:"client",env:{...process.env,NEXT_PUBLIC_API_BASE_URL:"http://127.0.0.1:4140/api/v1"},stdio:"ignore",windowsHide:true});
let browser;
try {
 for(let i=0;i<80;i++){try{await fetch("http://127.0.0.1:3140/");break}catch{await delay(250);if(i===79)throw Error("Next start failed");}}
 browser=await chromium.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:true});
 await mkdir("cook/stills/story-r03",{recursive:true});
 for(const width of [1440,768,375,320]){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://127.0.0.1:3140/",{waitUntil:"networkidle"});
  const section=page.getByRole("region",{name:"A watch for your moments"});
  const image=section.getByRole("img",{name:"Two people examining watches"});
  const link=section.getByRole("link",{name:"Explore watches"});
  assert.equal(await link.getAttribute("href"),"/catalog");
  assert.equal(await image.getAttribute("loading"),"lazy");
  await section.scrollIntoViewIfNeeded();
  await image.evaluate(img=>img.decode());
  assert(await image.evaluate(img=>img.naturalWidth>0));
  const framing=await image.evaluate(img=>{const box=img.getBoundingClientRect();const url=new URL(img.currentSrc);return {requested:Number(url.searchParams.get("w")),required:box.width*Math.max(1,(2400/1350)/(box.width/box.height))};});
  assert(framing.requested>=framing.required,`story image resolution ${width}`);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow ${width}`);
  await link.focus();assert(await link.evaluate(el=>el===document.activeElement));
  assert.notEqual(await link.evaluate(el=>getComputedStyle(el).outlineStyle),"none");
  await link.hover();assert.equal(await link.locator("svg").evaluate(el=>getComputedStyle(el).transform),"none");
  if(width===375){
    await page.addScriptTag({path:"node_modules/axe-core/axe.min.js"});
    const report=await section.evaluate(async el=>window.axe.run(el,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}}));
    console.log("AXE",JSON.stringify({violations:report.violations.map(v=>v.id),incomplete:report.incomplete.map(v=>v.id)}));
    assert.deepEqual(report.violations,[]);
  }
  await page.evaluate(()=>{document.activeElement?.blur();window.scrollTo(0,0)});
  await page.waitForTimeout(250);await page.mouse.move(0,0);
  const box=await section.evaluate(el=>{const b=el.getBoundingClientRect();return {top:Math.round(b.top+scrollY),height:Math.floor(b.height),width:Math.floor(b.width)}});
  const shot=await page.screenshot({fullPage:true});
  await sharp(shot).extract({left:0,top:box.top,width:box.width,height:box.height}).png().toFile(`cook/stills/story-r03/story-${width}.png`);
  assert.deepEqual(errors,[]);
  await page.close();
 }
 const dark=await browser.newPage({viewport:{width:375,height:900},reducedMotion:"reduce"});
 await dark.addInitScript(()=>localStorage.setItem("sevenco.theme.v1","dark"));
 await dark.goto("http://127.0.0.1:3140/",{waitUntil:"networkidle"});
 const section=dark.getByRole("region",{name:"A watch for your moments"});
 await section.scrollIntoViewIfNeeded();
 assert.equal(await section.evaluate(el=>getComputedStyle(el).colorScheme),"light");
 await dark.close();
 const broken=await browser.newPage({viewport:{width:375,height:900},reducedMotion:"reduce"});
 await broken.route("**/_next/image?**",route=>{const u=new URL(route.request().url());return (u.searchParams.get("url")||"").includes("sevenco-story.webp")?route.fulfill({status:503,body:"unavailable"}):route.continue();});
 await broken.goto("http://127.0.0.1:3140/",{waitUntil:"networkidle"});
 const story=broken.getByRole("region",{name:"A watch for your moments"});
 await story.scrollIntoViewIfNeeded();
 await broken.waitForFunction(()=>{const img=document.querySelector('img[alt="Two people examining watches"]');return img&&img.complete&&img.naturalWidth===0;});
 assert(await story.getByRole("link",{name:"Explore watches"}).isVisible());
 await broken.close();
 console.log("PASS: image, alt, lazy loading, link, focus, reduced motion, dark theme, broken image and overflow.");
}finally{if(browser)await browser.close();app.kill();await new Promise(r=>api.close(r));}

