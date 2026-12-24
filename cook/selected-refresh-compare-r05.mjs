import sharp from "sharp";
import {mkdir} from "node:fs/promises";
await mkdir("cook/compare/selected-refresh-r05",{recursive:true});
for(const width of [1440,768,375]){
 const ref=await sharp("C:/Users/PC/AppData/Local/Temp/codex-clipboard-QW4eG1.png").resize(720,550,{fit:"contain",position:"top",background:"#fff"}).png().toBuffer();
 const actual=await sharp(`cook/stills/selected-refresh-r05/selected-${width}.png`).resize(720,550,{fit:"contain",position:"top",background:"#fff"}).png().toBuffer();
 await sharp({create:{width:1440,height:550,channels:3,background:"#fff"}}).composite([{input:ref,left:0,top:0},{input:actual,left:720,top:0}]).png().toFile(`cook/compare/selected-refresh-r05/${width}.png`);
}
