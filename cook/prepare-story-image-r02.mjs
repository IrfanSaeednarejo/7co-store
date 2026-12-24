import sharp from "sharp";
await sharp("C:/Users/PC/AppData/Local/Temp/codex-clipboard-aQKMnF.png").resize({width:2400,withoutEnlargement:true}).webp({quality:86}).toFile("client/public/media/sevenco-story-next.webp");
const info=await sharp("client/public/media/sevenco-story-next.webp").metadata();
console.log(JSON.stringify({width:info.width,height:info.height,format:info.format}));
