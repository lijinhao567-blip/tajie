const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),game=path.join(root,'app/src/main/assets/game');
let html=fs.readFileSync(path.join(game,'index.html'),'utf8');
for(const f of ['style.css','art.css','feedback.css','upgrade.css'])html=html.replace('<link rel="stylesheet" href="'+f+'">',()=>'<style>'+fs.readFileSync(path.join(game,f),'utf8')+'</style>');
const pngData=file=>'data:image/png;base64,'+fs.readFileSync(path.join(game,file)).toString('base64');
html=html.replace('<link rel="icon" type="image/png" href="art/app-icon.png">',()=>'<link rel="icon" href="'+pngData('art/app-icon.png')+'">');
const embedded={};
for(const dir of ['characters','backgrounds']){
  for(const f of fs.readdirSync(path.join(game,'art',dir)).filter(f=>f.endsWith('.png'))){
    embedded[path.basename(f,'.png')]=pngData('art/'+dir+'/'+f);
  }
}
for(const f of fs.readdirSync(path.join(game,'art/cards')).filter(f=>f.endsWith('.webp'))){
  embedded['card-'+path.basename(f,'.webp')]='data:image/webp;base64,'+fs.readFileSync(path.join(game,'art/cards',f)).toString('base64');
}
// Blob URLs keep large embedded PNGs out of CSS custom-property size limits.
const createUrls=';for(const key of Object.keys(window.TOWER_ART)){const data=window.TOWER_ART[key],mime=data.slice(5,data.indexOf(";")),raw=atob(data.split(",")[1]);const bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);window.TOWER_ART[key]=URL.createObjectURL(new Blob([bytes],{type:mime}));}';
html=html.replace('<script src="engine.js"></script>',()=>'<script>window.TOWER_ART='+JSON.stringify(embedded)+createUrls+'</script><script src="engine.js"></script>');
for(const f of ['engine.js','audio.js','ui.js'])html=html.replace('<script src="'+f+'"></script>',()=>'<script>'+fs.readFileSync(path.join(game,f),'utf8')+'</script>');
fs.writeFileSync(path.join(root,'outputs/塔界-美术试玩.html'),html);
fs.copyFileSync(path.join(root,'README.md'),path.join(root,'outputs/使用说明.md'));
console.log('Packaged standalone art preview (all artwork embedded) and instructions.');
