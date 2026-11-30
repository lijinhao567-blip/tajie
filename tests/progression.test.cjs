const test=require('node:test');
const assert=require('node:assert/strict');
const T=require('../app/src/main/assets/game/engine.js');
const clone=s=>JSON.parse(JSON.stringify(s));
function battle(meta){const s=T.newRun(1267611,meta);return T.dispatch(s,{type:'enter',nodeId:s.nodes[0].id});}
function lose(meta,floor=1){const s=battle(meta);s.floor=floor;s.hp=1;s.battle.enemies[0].intent={type:'attack',amount:100,hits:1,label:'重击'};return T.dispatch(s,{type:'endTurn'});}
function win(meta){const s=battle(meta);s.floor=8;s.battle.enemies[0].hp=1;const c=s.battle.hand.find(c=>T.CARDS[c.id].target==='enemy');c.id='strike';return T.dispatch(s,{type:'play',uid:c.uid,targetUid:s.battle.enemies[0].uid});}
test('talent configuration and legacy metadata normalize to safe light-progression defaults',()=>{
 assert.equal(typeof T.normalizeMeta,'function');assert.equal(typeof T.upgradeTalent,'function');
 assert.deepEqual(T.normalizeMeta(),{unlocked:[],wins:0,runs:0,dust:0,talents:{vitality:0,wealth:0,insight:0}});
 const old={unlocked:['crown'],wins:2,runs:3};const m=T.normalizeMeta(old);assert.deepEqual(old,{unlocked:['crown'],wins:2,runs:3});
 assert.equal(m.wins,2);assert.equal(m.runs,3);assert.deepEqual(m.unlocked,['crown']);assert.equal(m.dust,0);
 assert.equal(T.TALENTS.vitality.name,'体魄');assert.equal(T.TALENTS.vitality.step,2);assert.equal(T.TALENTS.wealth.step,5);
 assert.deepEqual(T.TALENTS.vitality.costs,[6,10,14,18,22]);assert.deepEqual(T.TALENTS.insight.costs,[24,40]);assert.equal(T.TALENTS.insight.max,2);
});
test('talent upgrades charge each exact next cost, cap levels, and keep inputs immutable',()=>{
 for(const id of ['vitality','wealth','insight']){
  let meta=T.normalizeMeta({dust:200,wins:1,runs:2,unlocked:['crown']});let total=0;
  for(let level=0;level<T.TALENTS[id].max;level++){
   const before=clone(meta),next=T.upgradeTalent(meta,id);total+=T.TALENTS[id].costs[level];
   assert.notStrictEqual(next,meta);assert.deepEqual(meta,before);assert.equal(next.dust,200-total);assert.equal(next.talents[id],level+1);
   assert.equal(next.wins,1);assert.equal(next.runs,2);assert.deepEqual(next.unlocked,['crown']);meta=next;
  }
  assert.strictEqual(T.upgradeTalent(meta,id),meta);
 }
 const poor=T.normalizeMeta({dust:5});for(const id of ['vitality','wealth','insight','missing','__proto__'])assert.strictEqual(T.upgradeTalent(poor,id),poor);
 const exact=T.normalizeMeta({dust:6});assert.equal(T.upgradeTalent(exact,'wealth').dust,0);
});
test('new runs apply only approved permanent bonuses and spending never mutates an active run',()=>{
 const meta=T.normalizeMeta({dust:100,talents:{vitality:5,wealth:5,insight:2}});const s=T.newRun(54,meta);
 assert.equal(s.hp,70);assert.equal(s.maxHp,70);assert.equal(s.gold,85);
 assert.deepEqual(s.deck.filter(c=>c.upgraded).map(c=>c.id),['strike','defend']);assert.equal(s.deck.length,12);
 const b=T.dispatch(s,{type:'enter',nodeId:s.nodes[0].id});assert.equal(b.battle.energy,3);assert.equal(b.battle.hand.length,5);
 const one=T.newRun(54,T.normalizeMeta({talents:{vitality:1,wealth:2,insight:1}}));assert.equal(one.hp,62);assert.equal(one.gold,70);
 assert.deepEqual(one.deck.filter(c=>c.upgraded).map(c=>c.id),['strike']);
 const before=clone(one);const purchased=T.upgradeTalent(one.meta,'wealth');assert.deepEqual(one,before);
 assert.strictEqual(purchased,one.meta,'insufficient currency keeps original meta reference');
 const active=T.newRun(55,T.normalizeMeta({dust:100})),saved=clone(active);
 assert.notStrictEqual(T.upgradeTalent(active.meta,'vitality'),active.meta);assert.deepEqual(active,saved);
});
test('real wins and losses grant floor-scaled dust exactly once including after reload',()=>{
 assert.equal(typeof T.normalizeMeta,'function');
 for(const [ending,floor,expected] of [['loss',1,2],['loss',5,14],['loss',8,23],['win',8,38]]){
  const m=T.normalizeMeta({dust:7});const s=ending==='win'?win(m):lose(m,floor);
  assert.equal(s.result,ending);assert.equal(s.lastDust,expected);assert.equal(s.meta.dust,7+expected);assert.equal(s.meta.runs,1);
  assert.equal(s.meta.wins,ending==='win'?1:0);assert.equal(s.meta.unlocked.length,ending==='win'?3:0);
  const loaded=T.deserialize(T.serialize(s));assert.deepEqual(loaded,s);
  assert.strictEqual(T.dispatch(loaded,{type:'endTurn'}),loaded);assert.strictEqual(T.dispatch(loaded,{type:'play',uid:'missing'}),loaded);assert.equal(loaded.meta.dust,7+expected);
  const fresh=T.newRun(1,loaded.meta);assert.equal(fresh.meta.dust,7+expected);assert.equal(fresh.lastDust,0);
 }
});
test('legacy active and result saves migrate defaults without changing resources or retroactive awards',()=>{
 assert.equal(typeof T.normalizeMeta,'function');
 for(const source of [battle(),lose(undefined,5),win()]){
  const old=clone(source);delete old.meta.dust;delete old.meta.talents;delete old.lastDust;
  const before=clone(old);const loaded=T.deserialize(JSON.stringify(old));assert.ok(loaded);
  assert.deepEqual(loaded.deck,before.deck);assert.equal(loaded.hp,before.hp);assert.equal(loaded.maxHp,before.maxHp);assert.equal(loaded.gold,before.gold);
  assert.equal(loaded.meta.wins,before.meta.wins);assert.equal(loaded.meta.runs,before.meta.runs);assert.deepEqual(loaded.meta.unlocked,before.meta.unlocked);
  assert.equal(loaded.meta.dust,0);assert.deepEqual(loaded.meta.talents,{vitality:0,wealth:0,insight:0});assert.equal(loaded.lastDust,0);
  if(loaded.screen==='result'){assert.strictEqual(T.dispatch(loaded,{type:'endTurn'}),loaded);assert.equal(loaded.meta.dust,0);}
  assert.deepEqual(T.deserialize(T.serialize(loaded)),loaded);
 }
});
test('save validation rejects malformed or out-of-range new progression fields and unsafe keys',()=>{
 assert.equal(typeof T.normalizeMeta,'function');
 const bad=[s=>s.meta.dust=-1,s=>s.meta.dust=1.5,s=>s.meta.dust='3',s=>s.meta.dust=null,
  s=>s.meta.talents=null,s=>s.meta.talents=[],s=>s.meta.talents={vitality:1},s=>s.meta.talents.vitality=6,
  s=>s.meta.talents.wealth=-1,s=>s.meta.talents.insight=3,s=>s.meta.talents.insight='1',s=>s.meta.talents.wealth=1.5,
  s=>s.lastDust=-1,s=>s.lastDust=39,s=>s.lastDust='2'];
 for(const mutate of bad){const s=T.newRun(1);mutate(s);assert.equal(T.deserialize(JSON.stringify(s)),null);}
 const s=T.newRun(1);const raw=JSON.stringify(s).replace('"talents":{','"talents":{"__proto__":{},');assert.equal(T.deserialize(raw),null);
});
test('attack explanation previews actual multi-hit block absorption, vulnerability and HP caps',()=>{
 assert.equal(typeof T.enemyActionInfo,'function');const s=battle();const e=s.battle.enemies[0];e.strength=9;
 e.intent={type:'attack',amount:3,hits:2,label:'测试双击'};s.battle.vulnerable=2;s.battle.block=5;
 const before=clone(s),info=T.enemyActionInfo(s,e.uid);
 assert.deepEqual(s,before);assert.deepEqual(info,{name:'测试双击',type:'attack',target:'你',description:info.description,damagePerHit:4,hits:2,blocked:5,predictedLoss:3,poisonLoss:0,willAct:true});
 assert.ok(info.description.includes('4'));assert.ok(info.description.includes('3'));
 s.hp=2;assert.equal(T.enemyActionInfo(s,e.uid).predictedLoss,2);
 const override={type:'attack',amount:10,hits:1,label:'覆盖'};assert.equal(T.enemyActionInfo(s,e.uid,override).damagePerHit,15);assert.equal(e.intent.amount,3);
 assert.equal(T.enemyActionInfo(s,'missing'),null);assert.equal(T.enemyActionInfo(T.newRun(1),e.uid),null);
});
test('current enemy previews resolve player poison first while the move catalog stays hypothetical',()=>{
 const s=battle(),e=s.battle.enemies[0];e.id='puppet';e.name=T.ENEMIES.puppet.name;
 e.intent={type:'attack',amount:6,hits:1,label:'攻击'};s.hp=2;s.battle.poison=3;s.battle.block=5;
 const before=clone(s),lethal=T.enemyActionInfo(s,e.uid);
 assert.deepEqual(s,before);assert.equal(lethal.poisonLoss,2);assert.equal(lethal.willAct,false);
 assert.equal(lethal.damagePerHit,6);assert.equal(lethal.predictedLoss,0);assert.equal(lethal.blocked,0);
 assert.ok(lethal.description.includes('先因中毒'));assert.ok(lethal.description.includes('不会行动'));
 const moves=T.enemyMoves(s,e.uid);assert.deepEqual(moves.map(m=>m.type),['attack','defend']);
 assert.ok(moves.every(m=>m.poisonLoss===0&&m.willAct));assert.ok(moves.every(m=>!m.description.includes('不会行动')));
 assert.ok(moves[0].description.includes('伤害'));assert.ok(moves[1].description.includes('格挡'));assert.notEqual(moves[0].description,moves[1].description);
 assert.deepEqual(s,before);
 s.hp=5;s.battle.poison=3;s.battle.block=1;
 const remaining=T.enemyActionInfo(s,e.uid);assert.equal(remaining.poisonLoss,3);assert.equal(remaining.willAct,true);
 assert.equal(remaining.predictedLoss,2);assert.equal(remaining.blocked,1);assert.ok(remaining.description.includes('先因中毒失去 3'));
 assert.ok(remaining.description.includes('失去 2 点生命'));
 const resolved=T.dispatch(s,{type:'endTurn'});assert.equal(resolved.result,'loss');assert.equal(resolved.hp,0);
 const hypothetical=T.enemyActionInfo(s,e.uid,e.intent);assert.equal(hypothetical.poisonLoss,0);assert.equal(hypothetical.predictedLoss,5);assert.equal(hypothetical.willAct,true);
});
test('non-attack explanations state the exact poison, block, strength and vulnerable timing',()=>{
 assert.equal(typeof T.enemyActionInfo,'function');const s=battle(),uid=s.battle.enemies[0].uid;
 const info=type=>T.enemyActionInfo(s,uid,{type,amount:2,hits:1,label:'测试'});
 const poison=info('poison');assert.equal(poison.target,'你');assert.ok(poison.description.includes('下次结束回合'));assert.ok(poison.description.includes('无视格挡'));assert.ok(poison.description.includes('减少 1'));
 const defend=info('defend');assert.equal(defend.target,'自身');assert.ok(defend.description.includes('下一回合'));assert.ok(defend.description.includes('下次行动'));assert.ok(defend.description.includes('清空'));
 const strength=info('strength');assert.equal(strength.target,'自身');assert.ok(strength.description.includes('每一击'));assert.ok(strength.description.includes('本场战斗'));
 const debuff=info('debuff');assert.equal(debuff.target,'你');assert.ok(debuff.description.includes('1.5'));assert.ok(debuff.description.includes('本次'));assert.ok(debuff.description.includes('减少 1'));
 for(const type of ['poison','defend','strength','debuff']){const p=info(type);assert.equal(p.damagePerHit,0);assert.equal(p.blocked,0);assert.equal(p.predictedLoss,0);}
});
test('enemy move catalog is unique, pure and includes all regular and boss action cycles',()=>{
 assert.equal(typeof T.enemyMoves,'function');
 const expected={puppet:['attack','defend'],crow:['attack','debuff'],guard:['defend','attack'],priest:['strength','attack'],warden:['attack','defend','attack'],shade:['poison','attack','attack']};
 for(const [id,types] of Object.entries(expected)){
  const s=battle();const e=s.battle.enemies[0];e.id=id;e.name=T.ENEMIES[id].name;e.strength=2;e.elite=true;s.floor=6;
  const before=clone(s),moves=T.enemyMoves(s,e.uid);assert.deepEqual(s,before);assert.deepEqual(moves.map(m=>m.type),types);
  assert.equal(new Set(moves.map(m=>JSON.stringify(m))).size,moves.length);
  const attack=moves.find(m=>m.type==='attack');const expectedBase=T.ENEMIES[id].damage+3+2+2;
  if(['puppet','guard','priest','warden','shade'].includes(id))assert.equal(attack.damagePerHit,expectedBase);
 }
 assert.deepEqual(T.enemyMoves(T.newRun(1),'missing'),[]);assert.deepEqual(T.enemyMoves(battle(),'missing'),[]);
});
