import sharp from "sharp";
await sharp("C:/Users/PC/AppData/Local/Temp/codex-clipboard-aQKMnF.png").resize({width:1800,withoutEnlargement:true}).webp({quality:82}).toFile("client/public/media/sevenco-story.webp");
const info=await sharp("client/public/media/sevenco-story.webp").metadata();
console.log(JSON.stringify({width:info.width,height:info.height,format:info.format,size:info.size}));
