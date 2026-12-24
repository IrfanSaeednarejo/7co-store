import { chromium } from "../client/node_modules/playwright/index.mjs";
const browser=await chromium.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:true});
const page=await browser.newPage();
page.on("response",r=>{if(r.status()>=400) console.log(r.status(),new URL(r.url()).pathname)});
await page.goto("http://localhost:3000",{waitUntil:"networkidle"});
await browser.close();
