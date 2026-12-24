import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { chromium } from "../client/node_modules/playwright/index.mjs";
const source = await readFile("C:/Users/7cost/Downloads/7co_Images/Seven-Co Hero Video.mp4");
const server=createServer((req,res)=>{
 if(req.url==="/video.mp4"){
  const range=req.headers.range;
  if(range){const match=/bytes=([0-9]+)-([0-9]*)/.exec(range); const start=Number(match[1]); const end=match[2]?Number(match[2]):source.length-1;res.writeHead(206,{"Content-Type":"video/mp4","Content-Range":`bytes ${start}-${end}/${source.length}`,"Content-Length":end-start+1,"Accept-Ranges":"bytes"});res.end(source.subarray(start,end+1));}
  else{res.writeHead(200,{"Content-Type":"video/mp4","Content-Length":source.length,"Accept-Ranges":"bytes"});res.end(source);}
 }else{res.writeHead(200,{"Content-Type":"text/html"});res.end('<video src="/video.mp4" muted playsinline></video>');}
});
await new Promise(r=>server.listen(4181,"127.0.0.1",r));
const browser=await chromium.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:true});
try {
 const page=await browser.newPage();
 await page.goto("http://127.0.0.1:4181/");
 await page.locator("video").evaluate(v=>new Promise((resolve,reject)=>{if(v.readyState>=1)return resolve();v.onloadedmetadata=resolve;v.onerror=()=>reject(Error("Could not decode supplied MP4"));}));
 const metadata=await page.locator("video").evaluate(v=>({duration:v.duration,width:v.videoWidth,height:v.videoHeight,canPlay:v.canPlayType("video/mp4")}));
 console.log(JSON.stringify(metadata));
 await mkdir("cook/stills/source-video",{recursive:true});
 for(const [name,t] of [["first",0.05],["middle",metadata.duration/2],["late",metadata.duration*.85]]) {
  const frame=await page.locator("video").evaluate(async(v,t)=>{
    v.currentTime=Math.min(t,v.duration-.1);
    await new Promise((resolve,reject)=>{v.onseeked=resolve;v.onerror=()=>reject(Error("seek failed"));});
    const canvas=document.createElement("canvas");canvas.width=v.videoWidth;canvas.height=v.videoHeight;canvas.getContext("2d").drawImage(v,0,0);
    return canvas.toDataURL("image/jpeg",.88).split(",")[1];
  },t);
  await writeFile(`cook/stills/source-video/${name}.jpg`,Buffer.from(frame,"base64"));
 }
} finally {await browser.close();await new Promise(r=>server.close(r));}

