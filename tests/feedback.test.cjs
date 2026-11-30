const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../app/src/main/assets/game/engine.js');
const clone = s => JSON.parse(JSON.stringify(s));
function battle(seed=1) {
  const s=T.newRun(seed);return T.dispatch(s,{type:'enter',nodeId:s.nodes[0].id});
}
function fixture(id='strike') {
  const s=battle();
  const c=s.deck[0];c.id=id;s.battle.hand=[clone(c)];
  s.battle.draw=clone(s.deck.slice(1));s.battle.discard=[];s.battle.exhaust=[];
  s.battle.energy=3;s.battle.enemies[0].hp=100;s.battle.enemies[0].maxHp=100;
  return s;
}
const play=s=>({type:'play',uid:s.battle.hand[0].uid,targetUid:s.battle.enemies[0].uid});
function resolve(s,a) {
  assert.equal(typeof T.resolveAction,'function','feedback API exists');
  const before=clone(s),expected=T.dispatch(s,a),result=T.resolveAction(s,a);
  assert.deepEqual(result.state,expected);assert.deepEqual(s,before,'input remains immutable');
  for(const event of result.events){
    assert.ok(['card','hit','poison','gain','enemy','turn'].includes(event.kind));
    assert.equal(typeof event.source,'string');assert.equal(typeof event.target,'string');
    assert.equal(typeof event.label,'string');assert.ok(event.label.length>0);assert.ok(event.state);
    assert.notStrictEqual(event.state,result.state);
  }
  return result;
}
test('resolver preserves invalid-action identity and emits no events',()=>{
  const s=fixture('strike');
  for(const a of [{type:'play',uid:'missing'},{type:'play',uid:s.battle.hand[0].uid,targetUid:'missing'},{type:'buy',index:0},{type:'nonsense'}]){
    const r=resolve(s,a);assert.strictEqual(r.state,s);assert.deepEqual(r.events,[]);
  }
  const noEnergy=clone(s);noEnergy.battle.energy=0;
  const rejected=resolve(noEnergy,play(noEnergy));assert.strictEqual(rejected.state,noEnergy);assert.deepEqual(rejected.events,[]);
  const r=resolve(T.newRun(1),{type:'enter',nodeId:'f1-event'});assert.deepEqual(r.events,[]);assert.equal(r.state.screen,'event');
});
test('multi-hit traces card expenditure then each actual HP loss and absorbed block',()=>{
  const s=fixture('twinstrike');const uid=s.battle.enemies[0].uid;s.battle.enemies[0].block=6;
  const r=resolve(s,play(s));assert.deepEqual(r.events.map(e=>e.kind),['card','hit','hit']);
  const [start,a,b]=r.events;
  assert.equal(start.cardId,'twinstrike');assert.equal(start.state.battle.energy,2);assert.equal(start.state.battle.hand.length,0);
  assert.equal(start.state.battle.enemies[0].block,6);
  assert.deepEqual([a.source,a.target,a.amount,a.blocked],['player',uid,0,4]);assert.equal(a.state.battle.enemies[0].block,2);
  assert.deepEqual([b.amount,b.blocked],[2,2]);assert.equal(b.state.battle.enemies[0].hp,98);
  assert.ok(a.label.includes('双刃'));assert.ok(b.label.includes('伤害'));
});
test('overkill reports actual HP loss and skips remaining dead-target hits',()=>{
  const s=fixture('twinstrike');s.battle.enemies[0].hp=2;
  const r=resolve(s,play(s));assert.equal(r.state.screen,'reward');
  assert.equal(r.events.filter(e=>e.kind==='hit').length,1);assert.equal(r.events.find(e=>e.kind==='hit').amount,2);
});
test('area attacks trace each target in order and piercing never consumes block',()=>{
  let s=fixture('cleave');const first=s.battle.enemies[0];first.hp=2;first.block=3;
  s.battle.enemies.push({...clone(first),uid:'e999',hp:100,maxHp:100,block:0});
  const r=resolve(s,play(s));const hits=r.events.filter(e=>e.kind==='hit');assert.equal(hits.length,2);
  assert.deepEqual(hits.map(e=>[e.target,e.amount,e.blocked]),[[first.uid,2,3],['e999',7,0]]);
  assert.equal(hits[0].state.battle.enemies[1].hp,100);assert.equal(hits[1].state.battle.enemies[1].hp,93);
  s=fixture('piercing');s.battle.enemies[0].block=99;
  const hit=resolve(s,play(s)).events.find(e=>e.kind==='hit');assert.deepEqual([hit.amount,hit.blocked],[7,0]);assert.equal(hit.state.battle.enemies[0].block,99);
});
test('lethal enemy multi-hit attack reports only actual hits and stops before other enemies',()=>{
  const s=fixture();s.hp=2;s.battle.enemies[0].intent={type:'attack',amount:5,hits:2,label:'双击'};
  s.battle.enemies.push({...clone(s.battle.enemies[0]),uid:'e999',name:'后来者'});
  const r=resolve(s,{type:'endTurn'});assert.equal(r.state.result,'loss');
  assert.deepEqual(r.events.map(e=>e.kind),['enemy','hit']);assert.equal(r.events[1].amount,2);
  assert.ok(r.events.every(e=>e.source!=='e999'));
});
test('enemy sequence is player poison, enemy cue, hits, enemy poison, then next turn',()=>{
  const s=fixture();const enemy=s.battle.enemies[0],uid=enemy.uid;
  s.battle.poison=3;s.battle.block=6;enemy.poison=4;
  enemy.intent={type:'attack',amount:4,hits:2,label:'双击'};
  const r=resolve(s,{type:'endTurn'});
  assert.deepEqual(r.events.map(e=>e.kind),['poison','enemy','hit','hit','poison','turn']);
  const [p,cue,h1,h2,ep,turn]=r.events;
  assert.deepEqual([p.source,p.target,p.amount,p.blocked],['player','player',3,0]);assert.equal(p.state.hp,57);assert.equal(p.state.battle.poison,2);
  assert.equal(cue.source,uid);assert.ok(cue.label.includes(enemy.name));assert.ok(cue.label.includes('双击'));
  assert.deepEqual([h1.source,h1.target,h1.amount,h1.blocked],[uid,'player',0,4]);
  assert.deepEqual([h2.amount,h2.blocked],[2,2]);assert.equal(h2.state.hp,55);
  assert.deepEqual([ep.source,ep.target,ep.amount,ep.blocked],[uid,uid,4,0]);assert.equal(ep.state.battle.enemies[0].poison,3);
  assert.equal(turn.state.battle.turn,2);assert.equal(turn.state.battle.energy,3);assert.equal(turn.state.battle.hand.length,5);
  assert.equal(turn.state.battle.block,0);assert.deepEqual(turn.state,r.state);
});
test('lethal player poison prevents all enemy actions and lethal enemy poison prevents next turn',()=>{
  let s=fixture();s.hp=2;s.battle.poison=5;
  s.battle.enemies.push({...clone(s.battle.enemies[0]),uid:'e999',name:'第二敌人'});
  let r=resolve(s,{type:'endTurn'});assert.deepEqual(r.events.map(e=>e.kind),['poison']);
  assert.equal(r.events[0].amount,2);assert.equal(r.events[0].state.battle.poison,4);assert.equal(r.state.result,'loss');
  s=fixture();s.battle.enemies[0].hp=2;s.battle.enemies[0].poison=5;
  s.battle.enemies[0].intent={type:'defend',amount:9,hits:1,label:'护盾'};
  r=resolve(s,{type:'endTurn'});assert.deepEqual(r.events.map(e=>e.kind),['enemy','gain','poison']);
  assert.equal(r.events[2].amount,2);assert.equal(r.events[2].state.battle.enemies[0].block,9);
  assert.equal(r.state.screen,'reward');assert.ok(!r.events.some(e=>e.kind==='turn'));
});
test('power snapshots expose lasting gains and exhaustion while final state remains persistable',()=>{
  const s=fixture('fortify');const r=resolve(s,play(s));
  assert.deepEqual(r.events.map(e=>e.kind),['card','gain']);const gained=r.events[1];
  assert.equal(gained.cardId,'fortify');assert.ok(gained.label.includes('每回合'));assert.ok(gained.label.includes('3'));
  assert.equal(gained.state.battle.powers.block,3);assert.equal(gained.state.battle.exhaust.length,1);
  assert.deepEqual(T.deserialize(T.serialize(r.state)),r.state);assert.ok(!('events' in r.state));
  const next=resolve(r.state,{type:'endTurn'});const turn=next.events.at(-1);
  assert.equal(turn.kind,'turn');assert.equal(turn.state.battle.block,3);assert.ok(turn.label.includes('3'));
});
test('gain events describe actual heal, block, strength, energy, draw, cleansing and statuses',()=>{
  const checks=[
    ['defend','格挡',s=>{}],['focus','力量',s=>{}],['meditate','能量',s=>{}],
    ['preparation','抽',s=>{}],['siphon','回复 1',s=>{s.hp=59;}],
    ['antidote','清除',s=>{s.battle.poison=3;s.battle.vulnerable=2;}],
    ['poisonblade','中毒',s=>{}],['bash','易伤',s=>{}],['guardbreak','格挡',s=>{s.battle.enemies[0].block=5;}]
  ];
  for(const [id,label,prepare] of checks){
    const s=fixture(id);prepare(s);const r=resolve(s,play(s));
    assert.ok(r.events.some(e=>e.kind==='gain'&&e.label.includes(label)),id+' exposes '+label);
    if(['poisonblade','bash','guardbreak'].includes(id))assert.ok(r.events.some(e=>e.kind==='gain'&&e.target===s.battle.enemies[0].uid));
  }
});
test('every enemy non-attack action emits cue followed by status gain on the correct target',()=>{
  for(const [type,target,label] of [['defend','enemy','格挡'],['strength','enemy','力量'],['poison','player','中毒'],['debuff','player','易伤']]){
    const s=fixture();s.battle.enemies[0].intent={type,amount:2,hits:1,label:'测试意图'};
    const r=resolve(s,{type:'endTurn'});const [cue,gain]=r.events;
    assert.equal(cue.kind,'enemy');assert.equal(gain.kind,'gain');assert.equal(gain.source,s.battle.enemies[0].uid);
    assert.equal(gain.target,target==='enemy'?s.battle.enemies[0].uid:'player');assert.ok(gain.label.includes(label));
  }
});
test('event snapshots are isolated from later snapshots, final states and input',()=>{
  const s=fixture('twinstrike'),r=resolve(s,play(s));const final=clone(r.state),input=clone(s),later=clone(r.events[2].state);
  r.events[1].state.battle.enemies[0].hp=-999;r.events[1].state.deck[0].id='missing';
  assert.deepEqual(r.state,final);assert.deepEqual(s,input);assert.deepEqual(r.events[2].state,later);
  r.state.battle.enemies[0].hp=25;assert.equal(r.events[0].state.battle.enemies[0].hp,100);
});
test('resolver equals canonical dispatch through seeded legal runs without changing saved state',()=>{
  let actions=0;
  for(const seed of [1,98371,2654435761,4221879751]){
    let s=T.newRun(seed),steps=0;
    while(s.screen!=='result'&&steps++<1500){
      let a;
      if(s.screen==='map')a={type:'enter',nodeId:(s.nodes.find(n=>n.type==='rest'&&s.hp<40)||s.nodes.find(n=>n.type==='battle')||s.nodes[0]).id};
      else if(s.screen==='battle'){
        const c=s.battle.hand.find(c=>T.cardInfo(c).cost<=s.battle.energy);
        a=c?{type:'play',uid:c.uid,targetUid:s.battle.enemies.find(e=>e.hp>0).uid}:{type:'endTurn'};
      }else if(s.screen==='reward')a={type:'reward',index:0};
      else if(s.screen==='rest')a={type:'heal'};
      else if(s.screen==='event')a={type:'event',choice:'leave'};
      else a={type:'leave'};
      const r=resolve(s,a);assert.notStrictEqual(r.state,s,'legal action advances');
      assert.deepEqual(T.deserialize(T.serialize(r.state)),r.state);s=r.state;actions++;
    }
    assert.equal(s.screen,'result');
  }
  assert.ok(actions>100);console.log(`FEEDBACK: ${actions} legal actions match canonical dispatch and save roundtrip`);
});
