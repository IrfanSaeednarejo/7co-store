import sharp from "sharp";
import { mkdir } from "node:fs/promises";
await mkdir("cook/compare/r01",{recursive:true});
const refHeader="C:/Users/PC/AppData/Local/Temp/codex-clipboard-lNyk62.png";
const refMenu="C:/Users/PC/AppData/Local/Temp/codex-clipboard-6KFIFg.png";
async function side(name,a,b,w,h) {
  const left=await a.resize(w,h,{fit:"contain",position:"top",background:"#fff"}).png().toBuffer();
  const right=await b.resize(w,h,{fit:"contain",position:"top",background:"#fff"}).png().toBuffer();
  await sharp({create:{width:w*2,height:h,channels:3,background:"#fff"}}).composite([{input:left,left:0,top:0},{input:right,left:w,top:0}]).png().toFile(`cook/compare/r01/${name}.png`);
}
await side("header",sharp(refHeader).extract({left:0,top:0,width:1272,height:76}),sharp("cook/stills/r01/header-1440.png").extract({left:0,top:0,width:1440,height:77}),720,80);
await side("menu",sharp(refMenu),sharp("cook/stills/r01/menu-1440.png"),720,540);

