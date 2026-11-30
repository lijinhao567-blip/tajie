const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try {
const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.goto('file:///D:/Desktop/Tajie/outputs/'+encodeURIComponent('塔界-美术试玩.html'));
await page.locator('[data-action="new"]').click();await page.locator('[data-node]').first().click();
assert.equal(await page.locator('.hand-cards .playing-card').count(),5);
for(const img of await page.locator('.arena img').all())await img.evaluate(im=>im.decode());
assert.equal(await page.locator('.arena img').count(),2);
assert.equal(await page.evaluate(()=>typeof TowerAudio),'object');
for(const img of await page.locator('.card-art img').all())await img.evaluate(im=>im.decode());
assert.equal(await page.locator('.card-art img').count(),5);
assert.match(await page.locator('.hero-art').getAttribute('src'),/^(blob:|data:image\/png;base64,)/);
assert.match(await page.locator('#app').evaluate(el=>getComputedStyle(el,'::before').backgroundImage),/(blob:|data:image\/png;base64,)/);
assert.deepEqual(errors,[]);
console.log('Standalone file PASS: offline file:// menu/map/battle, five cards and embedded character/background artwork.');
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
