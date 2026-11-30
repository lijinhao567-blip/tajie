const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
const root=path.resolve(__dirname,'..');
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:4173');
const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('tajie.run.v1')));
async function reset(seed){
  await page.evaluate(seed=>{localStorage.clear();localStorage.setItem('tajie.run.v1',Tower.serialize(Tower.newRun(seed)));},seed);
  await page.reload();await page.locator('[data-action="resume"]').click();
}
await reset(1);
await page.locator('[data-node="f1-event"]').click();
await page.locator('[data-event="gold"]').click();
assert.equal((await read()).hp,54);assert.equal((await read()).gold,95);
await page.locator('[data-node="f2-rest"]').click();
await page.locator('[data-action="upgradeMenu"]').click();
await page.locator('[data-mode="upgrade"]').first().click();
assert.ok((await read()).deck.some(c=>c.upgraded));
await page.locator('[data-node="f3-shop"]').click();
await page.locator('[data-mode="shop"]').first().click();
assert.equal((await read()).deck.length,13);
await page.locator('[data-action="removeMenu"]').click();
await page.locator('[data-mode="remove"]').first().click();
assert.equal((await read()).deck.length,12);
await page.screenshot({path:path.join(root,'work/shop.png')});
await page.locator('[data-action="leave"]').click();
assert.equal((await read()).floor,4);
console.log('FLOW PASS: event costs, rest upgrade, shop buy/remove and return to map.');
await reset(1);
let steps=0,seen=new Set();
while(steps++<800){
 const s=await read();seen.add(s.screen);
 if(s.screen==='result'){console.log('FULL UI RUN: '+s.result+', floor '+s.floor+', '+steps+' legal clicks');break;}
 if(s.screen==='map'){
  const n=s.nodes.find(n=>n.type==='rest'&&s.hp<45)||s.nodes.find(n=>n.type==='battle')||s.nodes[0];
  await page.locator('[data-node="'+n.id+'"]').click();
 }else if(s.screen==='battle'){
  const c=s.battle.hand.filter(c=>({strike:1,defend:1,bash:2,focus:1,ironwall:2,crush:3,storm:2,phoenix:2,voidblade:2,crown:2,quickdraw:0,preparation:0,meditate:0}[c.id]??1)<=s.battle.energy).sort((a,b)=>{
   const score=c=>['focus','fortify','crown'].includes(c.id)?100:['defend','ironwall','antidote','preparation','meditate','envenom','phoenix'].includes(c.id)?0:20;return score(b)-score(a);
  })[0];
  if(c){
   await page.locator('[data-card="'+c.uid+'"][data-mode="hand"]').click();
   if(await page.locator('.enemy.targetable').count())await page.locator('.enemy.targetable:not(.defeated)').first().click();
  }else await page.locator('[data-action="endTurn"]').click();
 }else if(s.screen==='reward'){
  const i=s.reward.findIndex(c=>['poisonblade','focus','ironwall','twinstrike','siphon','piercing'].includes(c.id));
  if(i<0)await page.locator('[data-action="skip"]').click();else await page.locator('[data-mode="reward"][data-index="'+i+'"]').click();
 }else if(s.screen==='rest')await page.locator('[data-action="heal"]').click();
 else if(s.screen==='shop')await page.locator('[data-action="leave"]').click();
 else if(s.screen==='event')await page.locator('[data-event="leave"]').click();
}
assert.ok(steps<800,'UI run must terminate');
assert.equal((await read()).screen,'result');
await page.screenshot({path:path.join(root,'work/result.png')});
await page.locator('[data-action="new"]').click();
assert.equal((await read()).floor,1);assert.equal((await read()).screen,'map');
assert.deepEqual(errors,[]);
console.log('FLOW PASS: full battle/reward/8-floor/result/restart clicks, screens '+[...seen].join(', '));
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
