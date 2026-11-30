const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:4173/');
assert.equal(await page.evaluate(()=>typeof window.TowerAudio),'object','audio system is present');
const waves=await page.evaluate(async()=>{
 const result=[];
 for(const theme of ['explore','battle','boss']){
  const b=await TowerAudio.renderPreview(theme,3),v=b.getChannelData(0);
  let sum=0,peak=0;for(const x of v){sum+=x*x;peak=Math.max(peak,Math.abs(x));}
  result.push({theme,rms:Math.sqrt(sum/v.length),peak});
 }return result;
});
for(const w of waves){assert.ok(w.rms>.002&&w.rms<.5,JSON.stringify(w));assert.ok(w.peak<1);}
assert.ok(new Set(waves.map(w=>w.rms.toFixed(5))).size===3,'themes produce different audible signals');
await page.locator('[data-action="new"]').click();
await page.waitForFunction(()=>TowerAudio.getStatus().contextState==='running');
await page.waitForFunction(()=>TowerAudio.getStatus().musicReady);
assert.ok(await page.evaluate(()=>['card','hit','block','poison','coin','power','win','loss'].every(name=>TowerAudio.effect(name))));
await page.locator('[data-action="audio"]').first().click();
await page.locator('[data-audio="music"]').evaluate(el=>{el.value='25';el.dispatchEvent(new Event('input',{bubbles:true}));});
await page.locator('[data-audio="sfx"]').evaluate(el=>{el.value='70';el.dispatchEvent(new Event('input',{bubbles:true}));});
await page.locator('[data-action="mute"]').click();
assert.equal(await page.evaluate(()=>TowerAudio.getSettings().muted),true);
await page.reload();
assert.deepEqual(await page.evaluate(()=>TowerAudio.getSettings()),{music:.25,sfx:.7,muted:true});
await page.locator('[data-action="audio"]').first().click();
await page.locator('[data-action="mute"]').click();
await page.waitForFunction(()=>TowerAudio.getStatus().contextState==='running');
assert.deepEqual(errors,[]);
console.log('AUDIO PASS: 3 distinct audible rendered themes, gesture activation and persistent music/SFX/mute settings.',waves);
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
