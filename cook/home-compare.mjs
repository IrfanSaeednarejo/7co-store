import sharp from "sharp";
import {mkdir} from "node:fs/promises";
await mkdir("cook/compare/home-r02",{recursive:true});
for (const width of [1440,768,375]) {
  const ref=await sharp("C:/Users/PC/AppData/Local/Temp/codex-clipboard-IWmYjQ.png").resize(600,500,{fit:"contain",position:"top",background:"#fff"}).png().toBuffer();
  const actual=await sharp(`cook/stills/home-r02/home-refined-${width}.png`).extract({left:0,top:0,width,height:900}).resize(600,500,{fit:"contain",position:"top",background:"#fff"}).png().toBuffer();
  await sharp({create:{width:1200,height:500,channels:3,background:"#fff"}}).composite([{input:ref,left:0,top:0},{input:actual,left:600,top:0}]).png().toFile(`cook/compare/home-r02/${width}.png`);
}
