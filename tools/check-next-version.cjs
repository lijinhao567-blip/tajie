const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:4173/');
await page.evaluate(()=>{
 let s=Tower.newRun(1);s.floor=3;s=Tower.dispatch(s,{type:'enter',nodeId:s.nodes[0].id});
 s.hp=1;s.battle.enemies[0].intent={type:'attack',amount:99,hits:1,label:'攻击'};
 s=Tower.dispatch(s,{type:'endTurn'});
 localStorage.setItem('tajie.run.v1',Tower.serialize(s));localStorage.setItem('tajie.meta.v1',JSON.stringify(s.meta));
});
await page.reload();await page.locator('[data-action="growth"]').click();
assert.match(await page.locator('.dust-balance').textContent(),/8/);
await page.locator('[data-talent="vitality"]').click();
assert.match(await page.locator('.dust-balance').textContent(),/2/);
assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('tajie.meta.v1')).talents.vitality),1);
await page.screenshot({path:path.resolve(__dirname,'../outputs/新版-山门修行.png')});
await page.locator('[data-action="close"]').click();await page.locator('[data-action="new"]').click();
let s=await page.evaluate(()=>JSON.parse(localStorage.getItem('tajie.run.v1')));
assert.equal(s.maxHp,62);assert.equal(s.hp,62);assert.equal(s.meta.dust,2);
await page.reload();await page.locator('[data-action="resume"]').click();
assert.equal(await page.locator('.life').textContent(),'62');
await page.evaluate(()=>{
 let s=JSON.parse(localStorage.getItem('tajie.run.v1'));s=Tower.dispatch(s,{type:'enter',nodeId:s.nodes[0].id});
 s.hp=40;s.battle.block=5;s.battle.vulnerable=2;
 s.deck[0].id='strike';s.battle.hand=[JSON.parse(JSON.stringify(s.deck[0]))];
 s.battle.draw=JSON.parse(JSON.stringify(s.deck.slice(1)));s.battle.discard=[];s.battle.exhaust=[];
 s.battle.enemies[0].id='crow';s.battle.enemies[0].name='影鸦';
 s.battle.enemies[0].intent={type:'attack',amount:3,hits:2,label:'啄击'};
 localStorage.setItem('tajie.run.v1',Tower.serialize(s));
});
await page.reload();await page.locator('[data-action="resume"]').click();
await page.locator('[data-card="c1"]').click();
const before=await page.evaluate(()=>localStorage.getItem('tajie.run.v1'));
await page.locator('[data-inspect]').click();
assert.match(await page.locator('.damage-preview').textContent(),/预计损失生命\s*3/);
assert.match(await page.locator('.current-move').textContent(),/4/);
assert.ok(await page.locator('.move-list>div').count()>0);
assert.equal(await page.evaluate(()=>localStorage.getItem('tajie.run.v1')),before);
await page.screenshot({path:path.resolve(__dirname,'../outputs/新版-敌方招式.png')});
await page.locator('[data-action="close"]').click();
assert.equal(await page.locator('.enemy.targetable').count(),1);
for(const image of await page.locator('.card-art img').all())await image.evaluate(im=>im.decode());
await page.screenshot({path:path.resolve(__dirname,'../outputs/新版-战斗卡牌.png')});
const loaded=await page.evaluate(async()=>{
 const images=Object.keys(Tower.CARDS).map(id=>{const im=new Image();im.src='art/cards/'+id+'.webp';return im;});
 await Promise.all(images.map(im=>im.decode()));return images.filter(im=>im.naturalWidth>0).length;
});
assert.equal(loaded,23);
await page.evaluate(()=>{
 let s=JSON.parse(localStorage.getItem('tajie.run.v1'));s.battle.enemies[0].hp=1;s.battle.energy=3;
 s=Tower.dispatch(s,{type:'play',uid:'c1',targetUid:s.battle.enemies[0].uid});
 localStorage.setItem('tajie.run.v1',Tower.serialize(s));
});
await page.reload();await page.locator('[data-action="resume"]').click();
for(const image of await page.locator('.card-art img').all())await image.evaluate(im=>im.decode());
await page.screenshot({path:path.resolve(__dirname,'../outputs/新版-卡牌奖励.png')});
assert.equal(await page.locator('[data-mode="reward"] .card-art img').count(),3);
assert.deepEqual(errors,[]);
console.log('VERSION PASS: currency purchase + reload + next-run62HP, accurate inspectable enemy move without accidental play, all23 illustrations and reward art.');
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
