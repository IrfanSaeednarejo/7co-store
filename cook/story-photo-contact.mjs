import sharp from "sharp";import {readdir} from "node:fs/promises";
const names=(await readdir("cook/story-photo-previews")).filter(n=>n.endsWith(".jpg")).sort();const tiles=[];
for(let i=0;i<names.length;i++){const x=(i%4)*260,y=Math.floor(i/4)*215;const pic=await sharp("cook/story-photo-previews/"+names[i]).resize(240,180,{fit:"contain",background:"#eeeeee"}).png().toBuffer();const label=Buffer.from(`<svg width="240" height="25"><rect width="240" height="25" fill="white"/><text x="5" y="17" font-size="14" fill="black">${names[i]}</text></svg>`);tiles.push({input:pic,left:x,top:y},{input:label,left:x,top:y+180});}
await sharp({create:{width:1040,height:Math.ceil(names.length/4)*215,channels:3,background:"#fff"}}).composite(tiles).png().toFile("cook/story-photo-contact.png");
