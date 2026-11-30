const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
(async()=>{
const root=path.resolve(__dirname,'..');
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--disable-crash-reporter']});
try {
const context=await browser.newContext({viewport:{width:844,height:390},deviceScaleFactor:1,isMobile:true,hasTouch:true});
const page=await context.newPage(),errors=[];
page.on('pageerror',e=>errors.push(String(e)));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
await page.goto('http://127.0.0.1:4173');
await page.getByRole('button',{name:/开始探塔/}).waitFor();
await page.screenshot({path:path.join(root,'outputs/01-山门.png')});
await page.getByRole('button',{name:'游玩说明',exact:true}).click();
assert.equal(await page.getByRole('dialog').count(),1);
await page.getByRole('button',{name:'关闭',exact:true}).click();
await page.getByRole('button',{name:/开始探塔/}).click();
await page.locator('[data-node]').first().waitFor();
await page.screenshot({path:path.join(root,'outputs/02-选路.png')});
await page.locator('[data-node]').first().click();
await page.locator('.hand-cards .playing-card').first().waitFor();
assert.equal(await page.locator('.hand-cards .playing-card').count(),5);
await page.screenshot({path:path.join(root,'outputs/03-战斗.png')});
const overflow=await page.evaluate(()=>({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,viewport:innerHeight,hand:document.querySelector('.hand-cards').getBoundingClientRect().toJSON()}));
assert.ok(overflow.width<=844,'no horizontal page overflow');
assert.ok(overflow.hand.bottom<=390,'hand visible at phone landscape viewport');
await page.setViewportSize({width:740,height:360});
assert.ok(await page.locator('.hand-cards').evaluate(el=>el.getBoundingClientRect().bottom<=360),'hand visible on smaller landscape phones');
await page.setViewportSize({width:844,height:390});
let current=await page.evaluate(()=>JSON.parse(localStorage.getItem('tajie.run.v1')));
const attack=current.battle.hand.find(c=>windowNeverCalled(c));
function windowNeverCalled(c){return ['strike','bash'].includes(c.id);}
if(attack){
  await page.locator('[data-card="'+attack.uid+'"]').click();
  await page.locator('[data-target]').first().click();
}
const saved=await page.evaluate(()=>localStorage.getItem('tajie.run.v1'));
await page.reload();await page.getByRole('button',{name:/继续探塔/}).click();
assert.equal(await page.evaluate(()=>localStorage.getItem('tajie.run.v1')),saved,'reload retains exact combat');
await page.getByRole('button',{name:/结束回合/}).click();
await page.getByRole('button',{name:/牌组/}).click();await page.getByRole('dialog').waitFor();
await page.getByRole('button',{name:'关闭',exact:true}).click();
await page.setViewportSize({width:1280,height:800});
await page.screenshot({path:path.join(root,'outputs/04-桌面战斗.png')});
await page.setViewportSize({width:390,height:844});
assert.ok(await page.locator('.rotate-note').isVisible());
await page.screenshot({path:path.join(root,'work/portrait.png')});
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
await page.setViewportSize({width:844,height:390});
await page.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('tajie.run.v1'));
  s.battle.vulnerable=2;
  s.battle.enemies[0].intent={type:'attack',amount:3,hits:2,label:'啄击'};
  localStorage.setItem('tajie.run.v1',Tower.serialize(s));
});
await page.reload();await page.locator('[data-action="resume"]').click();
assert.equal(await page.locator('.intent').textContent(),'啄击 4 × 2','intent includes actual incoming vulnerable damage');
assert.deepEqual(errors,[]);
fs.writeFileSync(path.join(root,'work/ui-report.json'),JSON.stringify({passed:true,viewport:overflow,pageErrors:errors},null,2));
console.log('UI PASS: menu/help/map/play/end-turn/deck/save-resume, 844x390 + 1280x800 + portrait; no page errors.');
} finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exit(1)});
