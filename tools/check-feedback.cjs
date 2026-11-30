const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
const page=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:4173/');
async function fixture(cards,extra={}){
 await page.evaluate(({cards,extra})=>{
  let s=Tower.newRun(1);s=Tower.dispatch(s,{type:'enter',nodeId:s.nodes[0].id});
  s.deck=s.deck.map((c,i)=>({...c,id:cards[i]||'strike'}));
  s.battle.hand=JSON.parse(JSON.stringify(s.deck.slice(0,cards.length)));
  s.battle.draw=JSON.parse(JSON.stringify(s.deck.slice(cards.length)));
  s.battle.discard=[];s.battle.exhaust=[];
  s.hp=40;Object.assign(s.battle,extra);
  const e=s.battle.enemies[0];e.hp=200;e.maxHp=200;e.block=0;e.poison=0;
  e.intent={type:'attack',amount:6,hits:1,label:'攻击'};
  const raw=Tower.serialize(s);if(!raw)throw Error('Bad fixture');
  localStorage.setItem('tajie.run.v1',raw);
 },{cards,extra});
 await page.reload();await page.locator('[data-action="resume"]').click();
}
const saved=()=>page.evaluate(()=>localStorage.getItem('tajie.run.v1'));
async function settled(){await page.waitForFunction(()=>document.querySelector('#app').dataset.busy!=='true');}
await fixture(['bash'],{energy:0});
const before=await saved();
assert.ok(await page.locator('[data-mode="hand"]').isEnabled(),'insufficient-energy cards stay clickable to explain why');
await page.locator('[data-mode="hand"]').click();
await page.locator('.message-strip.warning').waitFor();
assert.match(await page.locator('.message-strip.warning').textContent(),/能量不足.*需要.*2.*当前.*0/);
assert.equal(await saved(),before,'rejected click preserves stored state');
await fixture(['strike','focus','defend']);
await page.locator('[data-card="c1"]').click();
assert.equal(await page.locator('.enemy.targetable .target-hint').count(),1);
await page.locator('[data-action="cancelTarget"]').click();
assert.equal(await page.locator('.enemy.targetable').count(),0);
await page.locator('[data-card="c1"]').click();await page.keyboard.press('Escape');
assert.equal(await page.locator('.enemy.targetable').count(),0);
assert.equal(await page.getByRole('dialog').count(),0);
await page.locator('[data-card="c1"]').click();await page.locator('[data-target]').click();
await page.locator('.fx-popup.damage').waitFor();
assert.match(await page.locator('.fx-popup.damage').first().textContent(),/6/);
await settled();
assert.equal(JSON.parse(await saved()).battle.enemies[0].hp,194);
await page.locator('[data-card="c2"]').click();
await settled();
assert.match(await page.locator('.power-tags').textContent(),/战意/);
await page.screenshot({path:path.resolve(__dirname,'../outputs/战斗反馈-持续能力.png')});
await page.locator('[data-card="c3"]').click();await settled();
await page.locator('[data-action="endTurn"]').click();
assert.equal(await page.locator('#app').getAttribute('data-busy'),'true');
const afterFirstClick=await saved();
await page.locator('[data-action="endTurn"]').dispatchEvent('click');
assert.equal(await saved(),afterFirstClick,'extra input during playback cannot apply another turn');
await page.locator('.fx-popup.blocked').waitFor();
await settled();
assert.equal(JSON.parse(await saved()).hp,39);
await fixture(['strike'],{poison:3});
await page.locator('[data-action="endTurn"]').click();
await page.locator('.fx-popup.poison').waitFor();
await page.screenshot({path:path.resolve(__dirname,'../outputs/战斗反馈-中毒.png')});
const committed=await saved();
assert.equal(JSON.parse(committed).hp,31);
await page.reload();await page.locator('[data-action="resume"]').click();
assert.equal(await saved(),committed,'reload during playback restores committed result, no duplicate damage');
await page.emulateMedia({reducedMotion:'reduce'});
await fixture(['strike']);
await page.locator('[data-card="c1"]').click();await page.locator('[data-target]').click();
await settled();
assert.equal(JSON.parse(await saved()).battle.enemies[0].hp,194);
await fixture(['focus','defend','strike'],{vulnerable:2,poison:3});
await page.locator('[data-card="c1"]').click();await settled();
await page.locator('[data-card="c2"]').click();await settled();
for(const [width,height] of [[844,390],[740,360]]){
 await page.setViewportSize({width,height});
 const box=await page.locator('.hand-cards').boundingBox();
 if(box.y+box.height>height){
  console.log(await page.evaluate(()=>Object.fromEntries(['.arena','.wanderer','.hero-art','.status-tags','.power-tags','.hand-cards'].map(s=>[s,document.querySelector(s)?.getBoundingClientRect().toJSON()]))));
  await page.screenshot({path:path.resolve(__dirname,'../work/feedback-layout-failure.png')});
 }
 assert.ok(box.y+box.height<=height,'all status and power tags keep hand visible at '+width+'x'+height);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
}
await page.screenshot({path:path.resolve(__dirname,'../outputs/战斗反馈-手机横屏.png')});
assert.deepEqual(errors,[]);
console.log('FEEDBACK PASS: energy reason without cost, targeting/cancel, hit/block/poison popups, visible powers, input locking, reload safety and reduced motion.');
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
