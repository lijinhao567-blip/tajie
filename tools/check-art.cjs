const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
const page=await browser.newPage({viewport:{width:1366,height:768}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:4173');
assert.equal(await page.locator('#app').getAttribute('data-scene'),'title');
assert.match(await page.locator('#app').evaluate(el=>getComputedStyle(el,'::before').backgroundImage),/title\.png/);
await page.screenshot({path:path.resolve(__dirname,'../outputs/美术接入-山门.png')});
async function show(scene,id){
 await page.evaluate(({scene,id})=>{
  let s=Tower.newRun(1);
  if(scene==='battle'){
   if(id==='warden'||id==='shade'){
    s.floor=id==='warden'?4:8;s.nodes=[{id:'test-boss',type:'boss',name:'首领',description:''}];
    s=Tower.dispatch(s,{type:'enter',nodeId:'test-boss'});
   }else{
    for(let seed=1;seed<1000;seed++){
     const fresh=Tower.newRun(Math.imul(seed,2654435761)>>>0);
     const next=Tower.dispatch(fresh,{type:'enter',nodeId:fresh.nodes.find(n=>n.type==='battle').id});
     if(next.battle.enemies[0].id===id){s=next;break;}
    }
   }
  }else{
   s.nodes=[{id:'test-node',type:scene,name:'地点',description:''}];
   s=Tower.dispatch(s,{type:'enter',nodeId:'test-node'});
  }
  const serialized=Tower.serialize(s);if(!serialized)throw Error('Invalid test fixture');
  localStorage.setItem('tajie.run.v1',serialized);
 },{scene,id});
 await page.reload();await page.locator('[data-action="resume"]').click();
 const imgs=page.locator('.arena img');
 for(let i=0;i<await imgs.count();i++)await imgs.nth(i).evaluate(im=>im.decode());
}
for(const id of ['puppet','crow','guard','priest','warden','shade']){
 await show('battle',id);
 assert.match(await page.locator('.enemy-art img').getAttribute('src'),new RegExp(id+'\\.png$'));
 assert.match(await page.locator('.hero-art').getAttribute('src'),/hero\.png$/);
 assert.equal(await page.locator('.playing-card img').count(),await page.locator('.playing-card').count());
 assert.equal(await page.locator('#app').getAttribute('data-scene'),id==='warden'||id==='shade'?'boss':'battle');
 await page.screenshot({path:path.resolve(__dirname,'../outputs/美术接入-'+id+'.png')});
}
for(const scene of ['rest','shop','event']){
 await show(scene);
 assert.equal(await page.locator('#app').getAttribute('data-scene'),scene);
 assert.match(await page.locator('#app').evaluate(el=>getComputedStyle(el,'::before').backgroundImage),new RegExp(scene+'\\.png'));
 await page.screenshot({path:path.resolve(__dirname,'../outputs/美术接入-'+scene+'.png')});
}
assert.deepEqual(errors,[]);
console.log('ART PASS: title background, hero + all6 enemies, boss/rest/shop/event backgrounds and illustrated cards; no script errors.');
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
