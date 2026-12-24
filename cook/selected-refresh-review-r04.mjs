import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {setTimeout as delay} from "node:timers/promises";
import {mkdir,readFile} from "node:fs/promises";
import {chromium} from "../client/node_modules/playwright/index.mjs";
import assert from "node:assert/strict";
import sharp from "sharp";
let mode="six";
const image={secureUrl:"https://res.cloudinary.com/test/image/upload/synthetic.jpg",alt:"Watch image for test",width:1600,height:800};
const api=createServer((req,res)=>{
 res.setHeader("Content-Type","application/json");
 const url=new URL(req.url,"http://localhost");
 if(mode==="error"&&url.pathname.endsWith("/products")){res.writeHead(503);return res.end("{}");}
 if(url.pathname.endsWith("/products")){
  const count=mode==="empty"?0:mode==="single"?1:6;
  const data=Array.from({length:count},(_,i)=>({name:i===2&&mode==="long"?"A particularly long synthetic watch name ".repeat(4):`Synthetic Watch ${i+1}`,slug:`synthetic-watch-${i+1}`,pricePaisa:(i+1)*1000000,currency:"PKR",available:i!==3,image:mode==="no-image"?null:{...image,...(mode==="portrait"?{width:600,height:800}:{}),secureUrl:`https://res.cloudinary.com/test/image/upload/synthetic-${i}.jpg`}}));
  res.end(JSON.stringify({data,meta:{page:1,pageSize:6,totalPages:count?1:0,totalItems:count}}));
 } else res.end(JSON.stringify({data:[]}));
});
await new Promise(r=>api.listen(4140,"127.0.0.1",r));
const app=spawn(process.execPath,["../node_modules/next/dist/bin/next","start","--port","3140"],{cwd:"client",env:{...process.env,NEXT_PUBLIC_API_BASE_URL:"http://127.0.0.1:4140/api/v1"},stdio:"ignore",windowsHide:true});
const samples=await Promise.all(["IMG_3774","IMG_3809","IMG_3823"].map(name=>readFile(`cook/stills/selected-fixtures/${name}.jpg`)));
const sample=samples[0];
let browser;
try{
 for(let i=0;i<80;i++){try{await fetch("http://127.0.0.1:3140/");break}catch{await delay(250);if(i===79)throw Error("Next start failed");}}
 browser=await chromium.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:true});
 await mkdir("cook/stills/selected-refresh-r04",{recursive:true});
 for(const width of [1440,768,375,320]){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/_next/image?**",async route=>{
   const u=new URL(route.request().url());
   const imageUrl=u.searchParams.get("url")||"";
   if(imageUrl.includes("res.cloudinary.com")){const index=Number((imageUrl.split("synthetic-")[1]||"0").split(".")[0]);return route.fulfill({status:200,contentType:"image/jpeg",body:samples[index%samples.length]});}
   return route.continue();
  });
  await page.goto("http://127.0.0.1:3140/",{waitUntil:"networkidle"});
  const section=page.locator("section").filter({has:page.getByRole("heading",{name:"Selected watches",exact:true})});
  const row=section.getByRole("region",{name:"Selected watches"});
  await row.waitFor();
  assert.equal(await row.locator("li").count(),5);
  assert.equal(await section.getByText("Unavailable",{exact:true}).count(),1);
  const firstLink=row.getByRole("link",{name:/Synthetic Watch 2/});
  assert.equal(await firstLink.getAttribute("href"),"/products/synthetic-watch-2");
  assert(await firstLink.getByText("View watch",{exact:true}).isVisible());
  assert.equal(await firstLink.locator("a").count(),0);
  assert.equal(await firstLink.locator("img").evaluate(el=>getComputedStyle(el).objectFit),"contain");
  await firstLink.hover();
  assert.equal(await firstLink.locator("img").evaluate(el=>getComputedStyle(el).transform),"none");
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`page overflow ${width}`);
  const next=section.getByRole("button",{name:"Next watches"}); const previous=section.getByRole("button",{name:"Previous watches"});
  assert(await previous.isDisabled());assert(await next.isEnabled());
  await next.click();await page.waitForFunction(()=>document.querySelector("#selected-watches-row").scrollLeft>0);
  await page.waitForFunction(()=>!document.querySelector('button[aria-label="Previous watches"]').disabled);
  assert(await previous.isEnabled());await previous.click();await page.waitForFunction(()=>document.querySelector("#selected-watches-row").scrollLeft<=1);
  await row.focus();await page.keyboard.press("ArrowRight");await page.waitForFunction(()=>document.querySelector("#selected-watches-row").scrollLeft>0);
  await row.evaluate(el=>el.scrollLeft=0);
  if(width===375){
    await page.addScriptTag({path:"node_modules/axe-core/axe.min.js"});
    const result=await section.evaluate(async el=>window.axe.run(el,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}}));
    console.log("AXE",JSON.stringify({violations:result.violations.map(v=>v.id),incomplete:result.incomplete.map(v=>v.id)}));
    assert.deepEqual(result.violations,[]);
  }
  await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
  await page.waitForTimeout(400);
  await row.evaluate(el => { el.scrollLeft=0; });
  await page.waitForTimeout(200);
  await page.mouse.move(0,0);
  const box=await section.evaluate(el=>{const b=el.getBoundingClientRect();return {top:Math.round(b.top+window.scrollY),height:Math.floor(b.height),width:Math.floor(b.width)};});
  const full=await page.screenshot({fullPage:true});
  await sharp(full).extract({left:0,top:box.top,width:box.width,height:box.height}).png().toFile(`cook/stills/selected-refresh-r04/selected-${width}.png`);
  assert.deepEqual(errors,[]);
  await page.close();
 }
 for(const state of ["empty","single","error","no-image","long","portrait"]){
  mode=state;const page=await browser.newPage({viewport:{width:320,height:900},reducedMotion:"reduce"});
  await page.route("**/_next/image?**",route=>route.fulfill({status:200,contentType:"image/jpeg",body:sample}));
  await page.goto("http://127.0.0.1:3140/",{waitUntil:"networkidle"});
  const expected=state==="empty"?"Watches will appear here as they’re published.":state==="single"?"Browse the catalog for current availability.":state==="error"?"Watches couldn’t load":null;
  if(expected)assert(await page.getByText(expected,{exact:true}).isVisible());
  if(state==="no-image")assert((await page.getByText("Image unavailable",{exact:true}).count())>0);
  if(state==="portrait")assert.equal(await page.getByRole("region",{name:"Selected watches"}).locator("img").first().evaluate(el=>getComputedStyle(el).objectFit),"cover");
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow ${state}`);
  await page.close();
 }
 console.log("PASS: carousel next/previous, keyboard scroll, availability, links, data states, overflow and page errors.");
}finally{if(browser)await browser.close();app.kill();await new Promise(r=>api.close(r));}
