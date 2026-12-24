import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {setTimeout as delay} from "node:timers/promises";
import {mkdir} from "node:fs/promises";
import {chromium} from "../client/node_modules/playwright/index.mjs";
import assert from "node:assert/strict";
let state="populated";
const api=createServer((req,res)=>{
 res.setHeader("Content-Type","application/json");
 const url=new URL(req.url,"http://localhost");
 if(state==="error"){res.writeHead(503);res.end("{}");return;}
 if(url.pathname.endsWith("/products")){
  const data=state==="empty"?[]:[{name:"Synthetic Watch",slug:"synthetic-watch",pricePaisa:1000000,currency:"PKR",available:true,image:{secureUrl:"https://res.cloudinary.com/test/image/upload/synthetic.jpg",alt:"Synthetic watch photograph",width:600,height:750}}];
  res.end(JSON.stringify({data,meta:{page:1,pageSize:6,totalPages:data.length?1:0,totalItems:data.length}}));
 }else{res.end(JSON.stringify({data:[]}));}
});
await new Promise(r=>api.listen(4140,"127.0.0.1",r));
const app=spawn(process.execPath,["../node_modules/next/dist/bin/next","start","--port","3140"],{cwd:"client",env:{...process.env,NEXT_PUBLIC_API_BASE_URL:"http://127.0.0.1:4140/api/v1"},stdio:"ignore",windowsHide:true});
let browser;
try {
 for(let i=0;i<80;i++){try{await fetch("http://127.0.0.1:3140/");break}catch{await delay(250);if(i===79)throw Error("Next failed to start");}}
 browser=await chromium.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:true});
 await mkdir("cook/stills/home-r04",{recursive:true});
 for(const width of [1440,768,375,320]){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"no-preference"});
  const errors=[]; page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://127.0.0.1:3140/",{waitUntil:"networkidle"});
  const video=page.locator("video");
  await video.waitFor();
  await page.waitForFunction(()=>{const v=document.querySelector("video");return v && v.readyState>=2 && !v.paused;});
  assert(await video.evaluate(v=>v.muted && v.loop && v.playsInline));
  assert.equal(await page.getByRole("link",{name:"View watch: Synthetic Watch"}).getAttribute("href"),"/products/synthetic-watch");
  assert(await page.getByRole("link",{name:"Browse watches",exact:true}).count()>0);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow ${width}`);
  await page.getByRole("button",{name:"Pause hero video"}).click();
  assert(await video.evaluate(v=>v.paused));
  await page.getByRole("button",{name:"Play hero video"}).click();
  await page.waitForFunction(()=>!document.querySelector("video").paused);
  await video.evaluate(async v=>{v.pause();v.currentTime=5;await new Promise(resolve=>v.addEventListener("seeked",resolve,{once:true}));});
  if(width===375) {
   await page.addScriptTag({path:"node_modules/axe-core/axe.min.js"});
   const report=await page.evaluate(async()=>window.axe.run(document.querySelector("main section"),{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}}));
   console.log("HERO AXE",JSON.stringify({violations:report.violations.map(v=>v.id),incomplete:report.incomplete.map(v=>v.id)}));
   assert.deepEqual(report.violations,[]);
  }
  await page.screenshot({path:`cook/stills/home-r04/hero-${width}.png`});
  assert.deepEqual(errors,[]);
  await page.close();
 }
 const reduced=await browser.newPage({viewport:{width:375,height:900},reducedMotion:"reduce"});
 const videoRequests=[]; reduced.on("request",r=>{if(r.url().includes("sevenco-hero.mp4"))videoRequests.push(r.url());});
 await reduced.goto("http://127.0.0.1:3140/",{waitUntil:"networkidle"});
 assert.equal(await reduced.locator("video").count(),0);
 assert.equal(await reduced.getByRole("button",{name:/hero video/}).count(),0);
 assert.equal(videoRequests.length,0);
 await reduced.screenshot({path:"cook/stills/home-r04/reduced-375.png"});
 await reduced.close();
 const broken=await browser.newPage();
 await broken.route("**/media/sevenco-hero.mp4",route=>route.abort());
 await broken.goto("http://127.0.0.1:3140/",{waitUntil:"networkidle"});
 await broken.waitForFunction(()=>!document.querySelector("video"));
 assert.equal(await broken.getByRole("button",{name:/hero video/}).count(),0);
 await broken.close();
 for(const mode of ["empty","error"]){
  state=mode;const page=await browser.newPage({reducedMotion:"reduce"});
  await page.goto("http://127.0.0.1:3140/",{waitUntil:"networkidle"});
  assert(await page.getByRole("heading",{name:"Find the watch for your day."}).isVisible());
  assert(await page.locator('img[src*="sevenco-hero-poster"]').count());
  assert(await page.getByText(mode==="empty"?"Watches will appear here as they’re published.":"Watches couldn’t load").isVisible());
  await page.close();
 }
 console.log("PASS: playback, pause/resume, reduced-motion no-download, broken-video poster, catalog states, responsive overflow, page errors.");
} finally {if(browser)await browser.close();app.kill();await new Promise(r=>api.close(r));}

