const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const enginePath = path.join(__dirname, '../app/src/main/assets/game/engine.js');
const T = fs.existsSync(enginePath) ? require(enginePath) : {};
const clone = s => JSON.parse(JSON.stringify(s));
function battle(seed = 1) { const s = T.newRun(seed); return T.dispatch(s, {type:'enter',nodeId:s.nodes[0].id}); }
function fixture(cards) {
  const s = battle(); s.battle.hand = cards.map((id,i)=>({id,uid:'fixture'+i,upgraded:false}));
  s.battle.draw=[]; s.battle.discard=[]; s.battle.exhaust=[]; s.battle.energy=20;
  s.battle.enemies[0].hp=200; s.battle.enemies[0].maxHp=200; return s;
}
test('new runs have complete deterministic starting state and 23 defined cards',()=>{
  assert.equal(typeof T.newRun, 'function');
  const a=T.newRun(15),b=T.newRun(15); assert.deepEqual(a,b);
  assert.equal(a.deck.length,12); assert.equal(a.hp,60); assert.equal(a.gold,60);
  assert.equal(a.floor,1); assert.equal(a.screen,'map'); assert.equal(Object.keys(T.CARDS).length,23);
  assert.equal(Object.values(T.CARDS).filter(c=>c.locked).length,3);
  assert.equal(a.nodes.length,2);assert.equal(a.nodes[0].type,'battle');
});
test('battle draws five and immutable dispatch never consumes resources for invalid actions',()=>{
  const s=battle(), snapshot=clone(s); assert.equal(s.battle.hand.length,5); assert.equal(s.battle.energy,3);
  const c=s.battle.hand.find(c=>T.cardInfo(c).target==='enemy');
  assert.strictEqual(T.dispatch(s,{type:'play',uid:'missing'}),s);
  assert.strictEqual(T.dispatch(s,{type:'play',uid:c.uid,targetUid:'missing'}),s);
  const low=clone(s); low.battle.energy=0;
  assert.strictEqual(T.dispatch(low,{type:'play',uid:c.uid,targetUid:low.battle.enemies[0].uid}),low);
  const next=T.dispatch(s,{type:'play',uid:c.uid,targetUid:s.battle.enemies[0].uid});
  assert.notStrictEqual(next,s); assert.deepEqual(s,snapshot); assert.ok(next.battle.energy<3);
});
test('strength and vulnerable multiply damage, block absorbs ordinary attacks',()=>{
  let s=fixture(['strike']); s.battle.strength=2; s.battle.enemies[0].vulnerable=2;s.battle.enemies[0].block=3;
  s=T.dispatch(s,{type:'play',uid:s.battle.hand[0].uid,targetUid:s.battle.enemies[0].uid});
  assert.equal(s.battle.enemies[0].hp,191); assert.equal(s.battle.enemies[0].block,0);
});
test('poison bypasses block, ticks at owner turn end and decays once; vulnerable lasts rounds',()=>{
  let s=fixture(['poisonblade']); let e=s.battle.enemies[0]; e.block=99; e.intent={type:'defend',amount:0,hits:1,label:'等待'};
  s=T.dispatch(s,{type:'play',uid:s.battle.hand[0].uid,targetUid:e.uid});
  assert.equal(s.battle.enemies[0].poison,3); s.battle.poison=3; s.battle.block=99; s.battle.vulnerable=2;
  s=T.dispatch(s,{type:'endTurn'}); assert.equal(s.hp,57);assert.equal(s.battle.poison,2);
  assert.equal(s.battle.enemies[0].hp,197);assert.equal(s.battle.enemies[0].poison,2);assert.equal(s.battle.vulnerable,1);
});
test('powers leave combat circulation and persist until the battle ends',()=>{
  let s=fixture(['focus']);s=T.dispatch(s,{type:'play',uid:s.battle.hand[0].uid});
  assert.equal(s.battle.exhaust.length,1);assert.equal(s.battle.strength,1);assert.equal(s.battle.powers.focus,1);
  s=T.dispatch(s,{type:'endTurn'});assert.equal(s.battle.strength,1);assert.equal(s.battle.exhaust.length,1);
});
test('discard recycling preserves every card and seeded combat replay',()=>{
  let a=battle(124),b=battle(124);
  for(let i=0;i<3;i++){a=T.dispatch(a,{type:'endTurn'});b=T.dispatch(b,{type:'endTurn'});}
  assert.deepEqual(a,b); assert.equal(a.battle.hand.length,5);
  const ids=['hand','draw','discard','exhaust'].flatMap(k=>a.battle[k].map(c=>c.uid));
  assert.equal(new Set(ids).size,12);assert.equal(ids.length,12);
});
test('reward selection and skip advance floors and floor four is a boss',()=>{
  let s=battle();s.battle.enemies[0].hp=1;s.battle.hand=[{id:'strike',uid:'killer',upgraded:false}];
  s=T.dispatch(s,{type:'play',uid:'killer',targetUid:s.battle.enemies[0].uid});
  assert.equal(s.screen,'reward');assert.equal(s.reward.length,3);assert.ok(s.reward.every(c=>!T.CARDS[c.id].locked));
  const size=s.deck.length;s=T.dispatch(s,{type:'reward',index:0});assert.equal(s.deck.length,size+1);assert.equal(s.floor,2);
  s.floor=3;s.screen='reward';s.reward=[{id:'strike',uid:'offer',upgraded:false}];
  s=T.dispatch(s,{type:'reward',index:-1});assert.equal(s.floor,4);assert.equal(s.nodes[0].type,'boss');
});
test('map offers two or three routes except bosses and uses the agreed enemy names',()=>{
  for(let floor=1;floor<=8;floor++){
    const s=T.newRun(12);s.floor=floor-1;s.screen='event';
    const next=T.dispatch(s,{type:'event',choice:'leave'});
    if(floor===4||floor===8){assert.equal(next.nodes.length,1);assert.equal(next.nodes[0].type,'boss');}
    else assert.ok(next.nodes.length>=2&&next.nodes.length<=3);
    if(floor===5)assert.deepEqual(next.nodes.map(n=>n.type),['battle','shop','event']);
    if(floor===6)assert.deepEqual(next.nodes.map(n=>n.type),['battle','elite','rest']);
    if(floor===7)assert.deepEqual(next.nodes.map(n=>n.type),['battle','rest','event']);
  }
  assert.deepEqual(Object.fromEntries(Object.entries(T.ENEMIES).map(([id,e])=>[id,e.name])),{
    puppet:'训练傀儡',crow:'影鸦',guard:'石卫',priest:'祭司',warden:'镇塔者',shade:'界主残影'
  });
  assert.equal(T.cardInfo({id:'strike',upgraded:true,uid:'c1'}).name,'斩击');
});
test('cards expose four classes and enemies follow their original distinct patterns',()=>{
  assert.equal(T.CARDS.defend.type,'defense');assert.equal(T.CARDS.ironwall.type,'defense');
  assert.deepEqual([...new Set(Object.values(T.CARDS).map(c=>c.type))].sort(),['attack','defense','power','skill']);
  const encounter=id=>{
    for(let seed=1;seed<100000;seed+=977){const s=battle(seed);if(s.battle.enemies[0].id===id)return s;}
    assert.fail('missing enemy '+id);
  };
  let s=encounter('puppet');assert.equal(s.battle.enemies[0].intent.type,'attack');
  s=T.dispatch(s,{type:'endTurn'});assert.equal(s.battle.enemies[0].intent.type,'defend');
  s=T.dispatch(s,{type:'endTurn'});assert.equal(s.battle.enemies[0].intent.type,'attack');assert.equal(s.battle.enemies[0].block,8);
  let p=encounter('priest');assert.equal(p.battle.enemies[0].intent.type,'strength');
  p=T.dispatch(p,{type:'endTurn'});assert.equal(p.battle.enemies[0].strength,2);assert.equal(p.battle.enemies[0].intent.type,'attack');assert.equal(p.battle.enemies[0].intent.amount,8);
});
test('shop enforces prices, one-time upgrades, removals and stock removal',()=>{
  let s=T.newRun(1);s.floor=5;s.nodes=[{id:'test',type:'shop',name:'商店',description:''}];
  s=T.dispatch(s,{type:'enter',nodeId:'test'});assert.equal(s.screen,'shop');assert.equal(s.shop.length,3);
  const uid=s.deck[0].uid;s=T.dispatch(s,{type:'upgrade',uid});assert.equal(s.gold,10);assert.equal(s.deck[0].upgraded,true);
  assert.strictEqual(T.dispatch(s,{type:'upgrade',uid}),s);assert.strictEqual(T.dispatch(s,{type:'buy',index:0}),s);
  s.gold=100;const stock=s.shop.length;const size=s.deck.length;s=T.dispatch(s,{type:'buy',index:0});
  assert.equal(s.gold,55);assert.equal(s.deck.length,size+1);assert.equal(s.shop.length,stock-1);
  s=T.dispatch(s,{type:'remove',uid});assert.equal(s.gold,15);assert.equal(s.deck.length,size);
  s=T.dispatch(s,{type:'leave'});assert.equal(s.floor,6);assert.equal(s.screen,'map');
});
test('rest heals or upgrades once and floor seven always includes rest',()=>{
  let s=T.newRun(2);s.floor=6;s.screen='event';s=T.dispatch(s,{type:'event',choice:'leave'});
  assert.ok(s.nodes.some(n=>n.type==='rest'));s=T.dispatch(s,{type:'enter',nodeId:s.nodes.find(n=>n.type==='rest').id});
  s.hp=20;s=T.dispatch(s,{type:'heal'});assert.equal(s.hp,38);assert.equal(s.floor,8);assert.equal(s.nodes[0].type,'boss');
  let r=T.newRun(2);r.nodes=[{id:'r',type:'rest',name:'休息',description:''}];r=T.dispatch(r,{type:'enter',nodeId:'r'});
  r=T.dispatch(r,{type:'upgrade',uid:r.deck[0].uid});assert.equal(r.deck[0].upgraded,true);assert.equal(r.floor,2);assert.equal(r.gold,60);
});
test('event choices have explicit gains and health cost and invalid choices do nothing',()=>{
  let s=T.newRun(9);s.screen='event';s.hp=30;assert.strictEqual(T.dispatch(s,{type:'event',choice:'oops'}),s);
  const gold=T.dispatch(s,{type:'event',choice:'gold'});assert.equal(gold.gold,95);assert.equal(gold.hp,24);assert.equal(gold.floor,2);
  const heal=T.dispatch(s,{type:'event',choice:'heal'});assert.equal(heal.hp,42);assert.equal(heal.gold,45);
});
test('defeat records run once and never grants victory unlocks',()=>{
  let s=battle();s.hp=1;s.battle.enemies[0].intent={type:'attack',amount:99,hits:1,label:'重击'};
  s=T.dispatch(s,{type:'endTurn'});assert.equal(s.screen,'result');assert.equal(s.result,'loss');assert.equal(s.hp,0);
  assert.equal(s.meta.runs,1);assert.equal(s.meta.wins,0);assert.deepEqual(s.meta.unlocked,[]);assert.strictEqual(T.dispatch(s,{type:'endTurn'}),s);
});
test('final boss victory grants three permanent unlocks and records once',()=>{
  let s=battle();s.floor=8;s.battle.enemies[0].hp=1;s.battle.hand=[{id:'strike',uid:'last',upgraded:false}];
  s=T.dispatch(s,{type:'play',uid:'last',targetUid:s.battle.enemies[0].uid});assert.equal(s.screen,'result');assert.equal(s.result,'win');
  assert.equal(s.meta.wins,1);assert.equal(s.meta.runs,1);assert.equal(s.lastUnlocks.length,3);assert.equal(s.meta.unlocked.length,3);
  const next=T.newRun(1,s.meta);assert.equal(next.meta.wins,1);assert.equal(next.meta.unlocked.length,3);
});
test('save round trips every normal screen and rejects corrupt, unsafe, or inconsistent data',()=>{
  for(const s of [T.newRun(2),battle(10)])assert.deepEqual(T.deserialize(T.serialize(s)),s);
  for(const raw of ['',null,'null','{}','{broken','{"version":99}'])assert.equal(T.deserialize(raw),null);
  for(const change of [s=>s.hp=Infinity,s=>s.deck[0].id='unknown',s=>s.gold=-1,s=>s.deck[0].uid=s.deck[1].uid,s=>s.screen='hacked']){
    let s=T.newRun(3);change(s);assert.equal(T.deserialize(JSON.stringify(s)),null);
  }
  let s=battle();s.battle.hand[0].uid='not-in-deck';assert.equal(T.deserialize(JSON.stringify(s)),null);
});
test('saved cards cannot collide with future ids, offers or unauthorized unlocks',()=>{
  for(const change of [s=>s.nextUid=1,s=>s.deck[0].id='crown',s=>s.reward=[clone(s.deck[0])],s=>s.deck[0].price=-100]){
    const s=T.newRun(5);change(s);assert.equal(T.deserialize(JSON.stringify(s)),null);
  }
  assert.equal(T.deserialize('{"__proto__":{"polluted":true}}'),null);assert.equal({}.polluted,undefined);
});
test('all 23 card effects and upgrades execute with finite bounded resources',()=>{
  for(const id of Object.keys(T.CARDS))for(const upgraded of [false,true]){
    const s=fixture([id]);s.battle.hand[0].upgraded=upgraded;s.hp=30;
    const c=s.battle.hand[0],info=T.cardInfo(c);assert.ok(info.description);assert.equal(info.upgraded,upgraded);
    const next=T.dispatch(s,{type:'play',uid:c.uid,targetUid:s.battle.enemies[0].uid});
    assert.notStrictEqual(next,s);assert.equal(next.battle.energy,20-info.cost+(id==='meditate'?(upgraded?2:1):0));
    assert.ok(next.hp>0&&next.hp<=60);assert.ok(next.battle.enemies[0].hp>=0);
  }
});
test('multi-hit strength, all-target damage, piercing, cleansing and persistent block work',()=>{
  let s=fixture(['twinstrike']);s.battle.strength=3;s=T.dispatch(s,{type:'play',uid:s.battle.hand[0].uid,targetUid:s.battle.enemies[0].uid});assert.equal(s.battle.enemies[0].hp,186);
  s=fixture(['cleave']);s.battle.enemies.push({...clone(s.battle.enemies[0]),uid:'second'});s=T.dispatch(s,{type:'play',uid:s.battle.hand[0].uid});assert.deepEqual(s.battle.enemies.map(e=>e.hp),[193,193]);
  s=fixture(['piercing']);s.battle.enemies[0].block=99;s=T.dispatch(s,{type:'play',uid:s.battle.hand[0].uid,targetUid:s.battle.enemies[0].uid});assert.equal(s.battle.enemies[0].hp,193);assert.equal(s.battle.enemies[0].block,99);
  s=fixture(['antidote']);s.battle.poison=9;s.battle.vulnerable=3;s=T.dispatch(s,{type:'play',uid:s.battle.hand[0].uid});assert.equal(s.battle.poison,0);assert.equal(s.battle.vulnerable,0);
  s=fixture(['fortify']);s=T.dispatch(s,{type:'play',uid:s.battle.hand[0].uid});s=T.dispatch(s,{type:'endTurn'});assert.equal(s.battle.block,3);
});
function simulate(seed){
 let s=T.newRun(seed),steps=0;
 while(s.screen!=='result' && steps++<2000){
  assert.deepEqual(T.deserialize(T.serialize(s)),s,'every reachable state must be resumable');
  if(s.screen==='map'){const n=s.nodes.find(n=>n.type==='rest'&&s.hp<45)||s.nodes.find(n=>n.type==='battle')||s.nodes[0];s=T.dispatch(s,{type:'enter',nodeId:n.id});}
  else if(s.screen==='battle'){
   const cards=s.battle.hand.filter(c=>T.cardInfo(c).cost<=s.battle.energy).sort((a,b)=>{
    const score=c=>T.CARDS[c.id].type==='power'?100: (T.CARDS[c.id].type==='attack'?20:0)+(c.upgraded?2:0);return score(b)-score(a);
   });
   if(cards.length){const c=cards[0];const e=s.battle.enemies.find(e=>e.hp>0);s=T.dispatch(s,{type:'play',uid:c.uid,targetUid:e.uid});}
   else s=T.dispatch(s,{type:'endTurn'});
  }else if(s.screen==='reward'){const i=s.reward.findIndex(c=>['poisonblade','focus','ironwall','twinstrike','siphon','piercing'].includes(c.id));s=T.dispatch(s,{type:'reward',index:i});}
  else if(s.screen==='rest')s=T.dispatch(s,{type:'heal'});
  else if(s.screen==='event')s=T.dispatch(s,{type:'event',choice:s.hp<40?'heal':'gold'});
  else if(s.screen==='shop')s=T.dispatch(s,{type:'leave'});
 }
 assert.equal(s.screen,'result','simulation must terminate with legal actions');return s;
}
test('legal-action simulation finishes eight-floor games with both victory and defeat possible',()=>{
 const seeds=Array.from({length:40},(_,i)=>Math.imul(i+1,2654435761)>>>0);
 assert.equal(new Set(seeds.map(seed=>battle(seed).battle.enemies[0].id)).size,4,'simulation seeds cover every regular enemy');
 const results=seeds.map(simulate);const wins=results.filter(s=>s.result==='win').length;
 console.log(`BALANCE: ${wins}/40 heuristic victories; average terminal floor ${(results.reduce((a,s)=>a+s.floor,0)/40).toFixed(1)}`);
 assert.ok(wins>=2,'ordinary legal play should be able to win');assert.ok(wins<40,'tower should retain meaningful risk');
 for(const s of results)assert.equal(s.meta.unlocked.length,s.result==='win'?3:0);
});
