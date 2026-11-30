(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Tower = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const COSTS = Object.freeze({ buy: 45, remove: 40, upgrade: 50 });
  const TALENTS = Object.freeze({
    vitality:Object.freeze({name:'体魄',max:5,step:2,costs:Object.freeze([6,10,14,18,22]),description:'每级最大生命+2'}),
    wealth:Object.freeze({name:'行囊',max:5,step:5,costs:Object.freeze([6,10,14,18,22]),description:'每级初始金币+5'}),
    insight:Object.freeze({name:'悟道',max:2,costs:Object.freeze([24,40]),description:'每级永久强化一张初始牌，先斩击后守势'})
  });
  const CARDS = {};
  function define(id, name, type, cost, description, upgradedDescription, effect, target, locked) {
    CARDS[id] = Object.freeze({ id, name, type, cost, description, upgradedDescription,
      effect, target: target || 'self', locked: !!locked });
  }
  define('strike','斩击','attack',1,'造成 6 点伤害。','造成 9 点伤害。',{damage:[6,9]},'enemy');
  define('defend','守势','defense',1,'获得 5 点格挡。','获得 8 点格挡。',{block:[5,8]});
  define('bash','破甲','attack',2,'造成 8 点伤害，施加 2 回合易伤。','造成 12 点伤害，施加 3 回合易伤。',{damage:[8,12],vulnerable:[2,3]},'enemy');
  define('cleave','横扫','attack',1,'对所有敌人造成 7 点伤害。','对所有敌人造成 10 点伤害。',{damage:[7,10]},'all');
  define('quickdraw','迅击','attack',0,'造成 3 点伤害，抽 1 张牌。','造成 5 点伤害，抽 1 张牌。',{damage:[3,5],draw:[1,1]},'enemy');
  define('poisonblade','淬毒刃','attack',1,'造成 4 点伤害，施加 3 层中毒。','造成 6 点伤害，施加 5 层中毒。',{damage:[4,6],poison:[3,5]},'enemy');
  define('ironwall','铁壁','defense',2,'获得 13 点格挡。','获得 18 点格挡。',{block:[13,18]});
  define('focus','战意','power',1,'本场战斗获得 1 点力量。能力牌离场。','本场战斗获得 2 点力量。能力牌离场。',{strength:[1,2]});
  define('envenom','毒雾','skill',1,'对所有敌人施加 4 层中毒。','对所有敌人施加 6 层中毒。',{poison:[4,6]},'all');
  define('twinstrike','双刃','attack',1,'造成 4 点伤害两次。力量对每次生效。','造成 6 点伤害两次。力量对每次生效。',{damage:[4,6],hits:2},'enemy');
  define('siphon','汲取','attack',1,'造成 5 点伤害，回复 3 点生命。','造成 8 点伤害，回复 5 点生命。',{damage:[5,8],heal:[3,5]},'enemy');
  define('preparation','筹谋','skill',0,'抽 2 张牌，消耗。','抽 3 张牌，消耗。',{draw:[2,3],exhaust:true});
  define('crush','陨击','attack',3,'造成 24 点伤害。','造成 32 点伤害。',{damage:[24,32]},'enemy');
  define('antidote','清心','skill',1,'清除自身中毒和易伤，获得 4 点格挡。','清除自身中毒和易伤，获得 7 点格挡。',{cleanse:true,block:[4,7]});
  define('meditate','凝神','skill',0,'获得 1 点能量，消耗。','获得 2 点能量，消耗。',{energy:[1,2],exhaust:true});
  define('fortify','壁垒','power',1,'每回合开始获得 3 点格挡。能力牌离场。','每回合开始获得 5 点格挡。能力牌离场。',{fortify:[3,5]});
  define('piercing','贯穿','attack',1,'无视格挡，造成 7 点伤害。','无视格挡，造成 11 点伤害。',{damage:[7,11],piercing:true},'enemy');
  define('storm','风暴','attack',2,'对所有敌人造成 11 点伤害，抽 1 张牌。','对所有敌人造成 15 点伤害，抽 1 张牌。',{damage:[11,15],draw:[1,1]},'all');
  define('guardbreak','震荡','attack',1,'清除敌人格挡，造成 6 点伤害。','清除敌人格挡，造成 10 点伤害。',{damage:[6,10],breakBlock:true},'enemy');
  define('ricochet','反击','attack',1,'造成 5 点伤害，获得 5 点格挡。','造成 8 点伤害，获得 8 点格挡。',{damage:[5,8],block:[5,8]},'enemy');
  define('phoenix','余烬重生','skill',2,'回复 12 点生命，消耗。','回复 18 点生命，消耗。',{heal:[12,18],exhaust:true},'self',true);
  define('voidblade','虚空刃','attack',2,'无视格挡，造成 18 点伤害。','无视格挡，造成 25 点伤害。',{damage:[18,25],piercing:true},'enemy',true);
  define('crown','王冠之誓','power',2,'获得 2 点力量，每回合开始获得 4 点格挡。能力牌离场。','获得 3 点力量，每回合开始获得 6 点格挡。能力牌离场。',{strength:[2,3],fortify:[4,6]},'self',true);
  Object.freeze(CARDS);
  const LOCKED = Object.keys(CARDS).filter(id => CARDS[id].locked);
  const ENEMIES = Object.freeze({
    puppet:{name:'训练傀儡',hp:25,damage:6},crow:{name:'影鸦',hp:22,damage:5},
    guard:{name:'石卫',hp:32,damage:7},priest:{name:'祭司',hp:27,damage:6},
    warden:{name:'镇塔者',hp:68,damage:10},shade:{name:'界主残影',hp:98,damage:11}
  });
  const copy = value => JSON.parse(JSON.stringify(value));
  const int = (v,min,max) => Number.isSafeInteger(v) && v >= min && v <= max;
  function random(s) {
    let n=s.rng>>>0; n^=n<<13; n^=n>>>17; n^=n<<5; s.rng=n>>>0;
    return s.rng/4294967296;
  }
  function shuffle(s, list) {
    for(let i=list.length-1;i>0;i--){const j=Math.floor(random(s)*(i+1));const c=list[i];list[i]=list[j];list[j]=c;}
    return list;
  }
  function uid(s,prefix){return prefix+(s.nextUid++);}
  function card(s,id){return {id,upgraded:false,uid:uid(s,'c')};}
  function cardInfo(c) {
    if(!c || !Object.prototype.hasOwnProperty.call(CARDS,c.id))return null;
    const d=CARDS[c.id];return {id:d.id,uid:c.uid,name:d.name,type:d.type,cost:d.cost,
      description:c.upgraded?d.upgradedDescription:d.description,upgradedDescription:d.upgradedDescription,
      upgraded:!!c.upgraded,target:d.target,locked:d.locked,price:c.price===undefined?COSTS.buy:c.price};
  }
  function normalizeMeta(meta) {
    meta=meta||{};const talents={};
    Object.keys(TALENTS).forEach(id=>{const value=meta.talents&&meta.talents[id];talents[id]=int(value,0,TALENTS[id].max)?value:0;});
    return {unlocked:LOCKED.filter(id=>Array.isArray(meta.unlocked)&&meta.unlocked.includes(id)),
      wins:int(meta.wins,0,1000000)?meta.wins:0,runs:int(meta.runs,0,1000000)?meta.runs:0,
      dust:int(meta.dust,0,Number.MAX_SAFE_INTEGER)?meta.dust:0,talents};
  }
  function validProgression(meta,legacy) {
    if(!meta||typeof meta!=='object'||Array.isArray(meta))return false;
    if(!(legacy&&meta.dust===undefined)&&!int(meta.dust,0,Number.MAX_SAFE_INTEGER))return false;
    if(legacy&&meta.talents===undefined)return true;
    const t=meta.talents;
    return !!t&&typeof t==='object'&&!Array.isArray(t)&&Object.keys(t).length===3&&
      Object.keys(TALENTS).every(id=>int(t[id],0,TALENTS[id].max));
  }
  function upgradeTalent(meta,id) {
    if(!Object.prototype.hasOwnProperty.call(TALENTS,id)||!validProgression(meta,true))return meta;
    const next=normalizeMeta(meta),talent=TALENTS[id],level=next.talents[id];
    if(level>=talent.max||next.dust<talent.costs[level])return meta;
    next.dust-=talent.costs[level];next.talents[id]++;return next;
  }
  function log(s,line){s.log.push(line);if(s.log.length>50)s.log.shift();}
  function node(s,type,name,description){return {id:'f'+s.floor+'-'+type,type,name,description};}
  function map(s) {
    s.screen='map';s.battle=null;s.reward=[];s.shop=[];s.message='选择一条路，向塔顶进发。';
    if(s.floor===4||s.floor===8){s.nodes=[node(s,'boss',s.floor===4?'镇塔者':'界主残影','首领战 · 无法绕过的试炼')];return;}
    const paths={
      battle:['破碎回廊','普通战斗 · 获得卡牌与金币'],
      elite:['赤痕禁室','强化敌人 · 更多金币与升级卡牌'],
      shop:['流浪商人','购牌 45 · 删牌 40 · 升级 50'],
      rest:['微光营火','回复 18 点生命，或免费升级一张牌'],
      event:['古老祭坛','用金币疗伤，或献出生命换取金币']
    };
    const routes={1:['battle','event'],2:['battle','rest'],3:['battle','shop'],
      5:['battle','shop','event'],6:['battle','elite','rest'],7:['battle','rest','event']};
    s.nodes=routes[s.floor].map(type=>node(s,type,paths[type][0],paths[type][1]));
  }
  function newRun(seed,meta) {
    seed=Number.isFinite(seed)?(seed>>>0):Date.now()>>>0;
    const s={version:1,seed,rng:seed||0x9e3779b9,nextUid:1,screen:'map',floor:1,hp:60,maxHp:60,gold:60,
      deck:[],meta:normalizeMeta(meta),nodes:[],battle:null,log:[],message:'',reward:[],shop:[],lastUnlocks:[],lastDust:0};
    s.maxHp+=TALENTS.vitality.step*s.meta.talents.vitality;s.hp=s.maxHp;s.gold+=TALENTS.wealth.step*s.meta.talents.wealth;
    ['strike','strike','strike','strike','strike','defend','defend','defend','defend','defend','bash','focus'].forEach(id=>s.deck.push(card(s,id)));
    if(s.meta.talents.insight>=1)s.deck.find(c=>c.id==='strike').upgraded=true;
    if(s.meta.talents.insight>=2)s.deck.find(c=>c.id==='defend').upgraded=true;
    map(s);return s;
  }
  function available(s){return Object.keys(CARDS).filter(id=>!CARDS[id].locked||s.meta.unlocked.includes(id));}
  function offers(s,elite){return shuffle(s,available(s).slice()).slice(0,3).map(id=>{const c=card(s,id);c.upgraded=!!elite;return c;});}
  function draw(s,amount){const b=s.battle;for(let i=0;i<amount && b.hand.length<10;i++){
    if(!b.draw.length){if(!b.discard.length)break;b.draw=shuffle(s,b.discard);b.discard=[];}
    b.hand.push(b.draw.pop());
  }}
  function intent(s,e) {
    const t=s.battle.turn,d=ENEMIES[e.id].damage+(e.elite?3:0)+(s.floor>4?2:0);
    let type='attack',amount=d,hits=1,label='攻击';
    if(e.id==='puppet'&&t%2===0){type='defend';amount=8;label='防御姿态 · 格挡';}
    if(e.id==='crow'){if(t%3===2){type='debuff';amount=2;label='鸦咒 · 易伤';}else {amount=Math.ceil(d/2);hits=2;label='啄击';}}
    if(e.id==='guard'&&t%3===1){type='defend';amount=9;label='铁盾 · 格挡';}
    if(e.id==='priest'&&t%2===1){type='strength';amount=2;label='献祭 · 力量';}
    if(e.id==='warden'&&t%3===2){type='defend';amount=14;label='闭锁 · 格挡';}
    if(e.id==='warden'&&t%3===0){amount=7;hits=2;label='双重镇压';}
    if(e.id==='shade'&&t%3===1){type='poison';amount=4;label='影蚀 · 中毒';}
    if(e.id==='shade'&&t%3===0){amount=8;hits=2;label='终焉双刃';}
    if(type==='attack')amount+=e.strength;
    return {type,amount,hits,label};
  }
  function enemyActionInfo(s,enemyUid,intentOverride) {
    const b=s&&s.battle,e=b&&b.enemies.find(enemy=>enemy.uid===enemyUid);
    if(!e)return null;
    const i=intentOverride||e.intent;
    if(!i||!['attack','defend','strength','poison','debuff'].includes(i.type)||!int(i.amount,0,100000)||!int(i.hits,1,10)||typeof i.label!=='string')return null;
    // Overrides describe hypothetical moves; current intent must follow end-turn poison.
    const hypothetical=!!intentOverride,poisonLoss=hypothetical?0:Math.min(s.hp,b.poison);
    const remainingHp=hypothetical?(s.hp||s.maxHp):s.hp-poisonLoss;
    const info={name:i.label,type:i.type,target:['attack','poison','debuff'].includes(i.type)?'你':'自身',
      description:'',damagePerHit:0,hits:i.hits,blocked:0,predictedLoss:0,poisonLoss,willAct:remainingHp>0};
    if(i.type==='attack'){
      info.damagePerHit=Math.floor(i.amount*(b.vulnerable>0?1.5:1));
      let hp=remainingHp,block=b.block;
      for(let h=0;h<i.hits&&hp>0;h++){
        const absorbed=Math.min(block,info.damagePerHit),lost=Math.min(hp,info.damagePerHit-absorbed);
        block-=absorbed;hp-=lost;info.blocked+=absorbed;info.predictedLoss+=lost;
      }
      info.description='对你造成 '+info.damagePerHit+' 点伤害 × '+info.hits+' 次'+(b.vulnerable>0?'（已计入易伤）':'')+'；预计格挡吸收 '+info.blocked+' 点，失去 '+info.predictedLoss+' 点生命。';
    }else if(i.type==='defend')info.description='自身获得 '+i.amount+' 点格挡；保留至你的下一回合，在该敌人下次行动开始时清空。';
    else if(i.type==='strength')info.description='自身获得 '+i.amount+' 点力量，本场战斗持续生效；之后每次攻击的每一击伤害增加 '+i.amount+' 点。';
    else if(i.type==='poison')info.description='对你施加 '+i.amount+' 层中毒；从你下次结束回合时结算，无视格挡失去等同层数的生命，随后中毒减少 1 层。';
    else if(i.type==='debuff')info.description='对你施加 '+i.amount+' 回合易伤；受到攻击伤害变为 1.5 倍并向下取整，每次敌方回合结束时持续时间减少 1 回合（本次敌方回合也会减少）。';
    if(!info.willAct)info.description=poisonLoss?'你会先因中毒失去 '+poisonLoss+' 点生命并倒下；该敌人不会行动。':'你已倒下；该敌人不会行动。';
    else if(poisonLoss)info.description='结束回合时先因中毒失去 '+poisonLoss+' 点生命；'+info.description;
    return info;
  }
  function enemyMoves(s,enemyUid) {
    if(!s||!s.battle||!s.battle.enemies.some(e=>e.uid===enemyUid))return [];
    const preview=copy(s),enemy=preview.battle.enemies.find(e=>e.uid===enemyUid),seen=new Set(),moves=[];
    for(let turn=1;turn<=6;turn++){
      preview.battle.turn=turn;const i=intent(preview,enemy),key=JSON.stringify([i.type,i.amount,i.hits,i.label]);
      if(!seen.has(key)){seen.add(key);moves.push(enemyActionInfo(s,enemyUid,i));}
    }
    return moves;
  }
  function startBattle(s,type) {
    let id=type==='boss'?(s.floor===4?'warden':'shade'):['puppet','crow','guard','priest'][Math.floor(random(s)*4)];
    const d=ENEMIES[id],elite=type==='elite';
    const hp=d.hp+(type==='boss'?0:s.floor*2)+(elite?18:0);
    s.battle={enemies:[{uid:uid(s,'e'),id,name:(elite?'精英 · ':'')+d.name,hp,maxHp:hp,block:0,
      strength:0,vulnerable:0,poison:0,elite,intent:null}],hand:[],draw:shuffle(s,copy(s.deck)),discard:[],exhaust:[],
      energy:3,block:0,strength:0,vulnerable:0,poison:0,turn:1,powers:{},kind:type};
    s.screen='battle';s.message='点击卡牌，再选择目标。';
    s.battle.enemies.forEach(e=>e.intent=intent(s,e));draw(s,5);log(s,'第 '+s.floor+' 层：遭遇 '+s.battle.enemies[0].name+'。');
  }
  function damage(target,amount,piercing){
    const previous=target.hp,absorbed=piercing?0:Math.min(target.block,amount);
    target.block-=absorbed;target.hp=Math.max(0,target.hp-(amount-absorbed));
    return {amount:previous-target.hp,blocked:absorbed};
  }
  // Feedback stays outside the run state. Each snapshot belongs only to its event.
  function emit(events,s,kind,source,target,label,detail) {
    if(events)events.push(Object.assign({kind,source,target,label},detail||{},{state:copy(s)}));
  }
  function finish(s,result) {
    s.screen='result';s.result=result;s.meta.runs++;s.lastUnlocks=[];
    s.lastDust=2+3*(s.floor-1)+(result==='win'?15:0);s.meta.dust+=s.lastDust;
    if(result==='win'){s.meta.wins++;s.lastUnlocks=LOCKED.filter(id=>!s.meta.unlocked.includes(id));s.meta.unlocked=LOCKED.slice();}
    s.message=result==='win'?'你越过虚空，抵达塔顶。':'火光熄灭，但你的经验会留下。';log(s,s.message);
  }
  function resolution(s) {
    if(s.hp<=0){s.hp=0;finish(s,'loss');return true;}
    if(s.battle.enemies.every(e=>e.hp<=0)){
      const kind=s.battle.kind;s.gold+=kind==='elite'?35:kind==='boss'?40:20;
      log(s,'战斗胜利，获得金币。');
      if(s.floor===8){finish(s,'win');return true;}
      s.hp=Math.min(s.maxHp,s.hp+4);s.screen='reward';s.reward=offers(s,kind==='elite');s.message='选择一张卡牌加入牌组，或跳过。';
      return true;
    }return false;
  }
  function play(s,index,targetUid,events) {
    const b=s.battle,c=b.hand.splice(index,1)[0],d=CARDS[c.id],f=d.effect,n=c.upgraded?1:0;
    const val=k=>f[k]?f[k][n]:0;b.energy-=d.cost;
    const gain=(target,label)=>emit(events,s,'gain','player',target,label,{cardId:c.id});
    emit(events,s,'card','player',d.target==='enemy'?targetUid:'player','打出 '+d.name,{cardId:c.id});
    const targets=d.target==='all'?b.enemies.filter(e=>e.hp>0):d.target==='enemy'?[b.enemies.find(e=>e.uid===targetUid)]:[];
    targets.forEach(e=>{
      if(f.breakBlock){const removed=e.block;e.block=0;if(removed)gain(e.uid,'清除 '+removed+' 点格挡');}
      if(f.damage)for(let h=0;h<(f.hits||1);h++){
        const alive=e.hp>0,result=damage(e,Math.floor((val('damage')+b.strength)*(e.vulnerable>0?1.5:1)),f.piercing);
        if(alive)emit(events,s,'hit','player',e.uid,d.name+' · 造成 '+result.amount+' 点伤害'+(result.blocked?' · 格挡 '+result.blocked:''),Object.assign({cardId:c.id},result));
      }
      if(e.hp>0){
        e.poison+=val('poison');if(val('poison'))gain(e.uid,'中毒 +'+val('poison')+' 层');
        e.vulnerable+=val('vulnerable');if(val('vulnerable'))gain(e.uid,'易伤 +'+val('vulnerable')+' 回合');
      }
    });
    b.block+=val('block');if(val('block'))gain('player','格挡 +'+val('block'));
    b.strength+=val('strength');if(val('strength'))gain('player','力量 +'+val('strength'));
    b.energy+=val('energy');if(val('energy'))gain('player','能量 +'+val('energy'));
    const healed=Math.min(s.maxHp,s.hp+val('heal'))-s.hp;s.hp+=healed;
    if(healed)gain('player','回复 '+healed+' 点生命');
    if(f.cleanse){
      const poison=b.poison,vulnerable=b.vulnerable;b.poison=0;b.vulnerable=0;
      if(poison||vulnerable)gain('player','清除中毒 '+poison+' 层、易伤 '+vulnerable+' 回合');
    }
    if(d.type==='power'){b.powers[c.id]=(b.powers[c.id]||0)+1;b.powers.block=(b.powers.block||0)+val('fortify');}
    (d.type==='power'||f.exhaust?b.exhaust:b.discard).push(c);
    if(d.type==='power')gain('player',d.name+' · '+(val('fortify')?'每回合开始获得 '+val('fortify')+' 点格挡':'能力持续生效')+' · 能力牌离场');
    if(f.draw){const before=b.hand.length;draw(s,val('draw'));gain('player','抽取 '+(b.hand.length-before)+' 张牌');}
    log(s,'打出 '+cardInfo(c).name+'。');resolution(s);
  }
  function endTurn(s,events) {
    const b=s.battle;b.discard.push(...b.hand);b.hand=[];
    if(b.poison>0){
      const previous=s.hp;s.hp=Math.max(0,s.hp-b.poison);log(s,'中毒：失去 '+b.poison+' 点生命。');b.poison--;
      emit(events,s,'poison','player','player','中毒 · 失去 '+(previous-s.hp)+' 点生命 · 剩余 '+b.poison+' 层',{amount:previous-s.hp,blocked:0});
    }
    if(resolution(s))return;
    for(const e of b.enemies.filter(e=>e.hp>0)){
      e.block=0;const i=e.intent;
      const target=['attack','poison','debuff'].includes(i.type)?'player':e.uid;
      emit(events,s,'enemy',e.uid,target,e.name+' · '+i.label);
      if(i.type==='attack'){
        for(let h=0;h<i.hits;h++){
          const previous=s.hp,amount=Math.floor(i.amount*(b.vulnerable>0?1.5:1));
          const blocked=Math.min(b.block,amount);b.block-=blocked;s.hp=Math.max(0,s.hp-amount+blocked);
          if(previous>0)emit(events,s,'hit',e.uid,'player',e.name+' · '+i.label+' · 造成 '+(previous-s.hp)+' 点伤害'+(blocked?' · 格挡 '+blocked:''),{amount:previous-s.hp,blocked});
        }
        log(s,e.name+' '+i.label+'。');
      }else{
        let label='';
        if(i.type==='defend'){e.block+=i.amount;label='格挡 +'+i.amount;}
        else if(i.type==='poison'){b.poison+=i.amount;label='中毒 +'+i.amount+' 层';}
        else if(i.type==='debuff'){b.vulnerable+=i.amount;label='易伤 +'+i.amount+' 回合';}
        else if(i.type==='strength'){e.strength+=i.amount;label='力量 +'+i.amount;}
        if(label)emit(events,s,'gain',e.uid,target,label);
      }
      if(e.poison>0){
        const previous=e.hp;e.hp=Math.max(0,e.hp-e.poison);e.poison--;
        emit(events,s,'poison',e.uid,e.uid,'中毒 · 失去 '+(previous-e.hp)+' 点生命 · 剩余 '+e.poison+' 层',{amount:previous-e.hp,blocked:0});
      }
      if(e.vulnerable>0){e.vulnerable--;emit(events,s,'gain',e.uid,e.uid,'易伤减少 1 回合 · 剩余 '+e.vulnerable+' 回合');}
      if(resolution(s))return;
    }
    if(b.vulnerable>0){b.vulnerable--;emit(events,s,'gain','player','player','易伤减少 1 回合 · 剩余 '+b.vulnerable+' 回合');}
    b.turn++;b.block=b.powers.block||0;b.energy=3;b.enemies.filter(e=>e.hp>0).forEach(e=>e.intent=intent(s,e));
    draw(s,5);s.message='第 '+b.turn+' 回合 · 选择你的行动。';
    emit(events,s,'turn','player','player','第 '+b.turn+' 回合 · 能量回复至 3 · 抽取 '+b.hand.length+' 张牌 · 格挡 '+b.block);
  }
  function advance(s){s.floor++;map(s);}
  function applyAction(state,action,events) {
    if(!state||!action||typeof action.type!=='string'||state.screen==='result')return state;
    const t=action.type;let index=-1,nodeChoice;
    if(t==='enter'){
      if(state.screen!=='map'||!(nodeChoice=state.nodes.find(n=>n.id===action.nodeId)))return state;
    }else if(t==='play'){
      if(state.screen!=='battle')return state;
      index=state.battle.hand.findIndex(c=>c.uid===action.uid);if(index<0)return state;
      const d=CARDS[state.battle.hand[index].id];if(state.battle.energy<d.cost)return state;
      if(d.target==='enemy'&&!state.battle.enemies.some(e=>e.uid===action.targetUid&&e.hp>0))return state;
    }else if(t==='endTurn'){if(state.screen!=='battle')return state;}
    else if(t==='reward'){if(state.screen!=='reward'||!int(action.index,-1,state.reward.length-1))return state;}
    else if(t==='buy'){if(state.screen!=='shop'||!int(action.index,0,state.shop.length-1)||state.gold<COSTS.buy||state.deck.length>=100)return state;}
    else if(t==='remove'){
      index=state.deck.findIndex(c=>c.uid===action.uid);
      if(state.screen!=='shop'||index<0||state.gold<COSTS.remove||state.deck.length<=5)return state;
    }else if(t==='upgrade'){
      index=state.deck.findIndex(c=>c.uid===action.uid);
      if(!['rest','shop'].includes(state.screen)||index<0||state.deck[index].upgraded||(state.screen==='shop'&&state.gold<COSTS.upgrade))return state;
    }else if(t==='heal'){if(state.screen!=='rest')return state;}
    else if(t==='leave'){if(!['shop','rest','event'].includes(state.screen))return state;}
    else if(t==='event'){
      if(state.screen!=='event'||!['heal','gold','leave'].includes(action.choice)||(action.choice==='heal'&&state.gold<15)||(action.choice==='gold'&&state.hp<=6))return state;
    }else return state;
    const s=copy(state);s.message='';
    if(t==='enter'){
      if(['battle','elite','boss'].includes(nodeChoice.type))startBattle(s,nodeChoice.type);
      else {s.screen=nodeChoice.type;s.battle=null;if(s.screen==='shop')s.shop=offers(s,false).map(c=>Object.assign(c,{price:COSTS.buy}));
        s.message=s.screen==='rest'?'回复 18 点生命，或升级一张牌。':s.screen==='shop'?'购牌 45 · 删牌 40 · 升级 50':'疗伤：15 金币回复 12 生命；献血：6 生命换取 35 金币。';}
    }else if(t==='play')play(s,index,action.targetUid,events);
    else if(t==='endTurn')endTurn(s,events);
    else if(t==='reward'){if(action.index>=0&&s.deck.length<100)s.deck.push(s.reward[action.index]);advance(s);}
    else if(t==='buy'){const c=s.shop.splice(action.index,1)[0];delete c.price;s.deck.push(c);s.gold-=COSTS.buy;s.message='卡牌已加入牌组。';}
    else if(t==='remove'){s.deck.splice(index,1);s.gold-=COSTS.remove;s.message='卡牌已移除。';}
    else if(t==='upgrade'){s.deck[index].upgraded=true;if(s.screen==='shop'){s.gold-=COSTS.upgrade;s.message='卡牌已升级。';}else advance(s);}
    else if(t==='heal'){s.hp=Math.min(s.maxHp,s.hp+18);advance(s);}
    else if(t==='leave')advance(s);
    else if(t==='event'){
      if(action.choice==='heal'){s.gold-=15;s.hp=Math.min(s.maxHp,s.hp+12);}
      if(action.choice==='gold'){s.hp-=6;s.gold+=35;}advance(s);
    }return s;
  }
  function dispatch(state,action){return applyAction(state,action,null);}
  function resolveAction(state,action){const events=[];return {state:applyAction(state,action,events),events};}
  const SCREENS=['map','battle','reward','shop','rest','event','result'];
  function validCard(c){return c&&typeof c==='object'&&Object.prototype.hasOwnProperty.call(CARDS,c.id)&&typeof c.upgraded==='boolean'&&typeof c.uid==='string'&&/^c[1-9][0-9]{0,7}$/.test(c.uid)&&(c.price===undefined||c.price===COSTS.buy);}
  function validCards(a,max){return Array.isArray(a)&&a.length<=max&&a.every(validCard)&&new Set(a.map(c=>c.uid)).size===a.length;}
  function validStatus(o){return ['block','strength','vulnerable','poison'].every(k=>int(o[k],0,100000));}
  function validState(s) {
    if(!s||typeof s!=='object'||s.version!==1||!SCREENS.includes(s.screen)||!int(s.seed,0,4294967295)||!int(s.rng,1,4294967295)||!int(s.nextUid,1,10000000))return false;
    if(!int(s.floor,1,8)||!int(s.maxHp,1,999)||!int(s.hp,0,s.maxHp)||!int(s.gold,0,1000000)||!validCards(s.deck,100)||s.deck.length<5)return false;
    if(!s.meta||!int(s.meta.wins,0,1000000)||!int(s.meta.runs,s.meta.wins,1000000)||!Array.isArray(s.meta.unlocked)||s.meta.unlocked.some(id=>!LOCKED.includes(id))||new Set(s.meta.unlocked).size!==s.meta.unlocked.length)return false;
    if(!validProgression(s.meta,false)||!int(s.lastDust,0,38))return false;
    if(!Array.isArray(s.lastUnlocks)||s.lastUnlocks.some(id=>!s.meta.unlocked.includes(id)))return false;
    if(!Array.isArray(s.nodes)||s.nodes.length<1||s.nodes.length>5||s.nodes.some(n=>!n||typeof n.id!=='string'||!['battle','elite','boss','shop','rest','event'].includes(n.type)||typeof n.name!=='string'||typeof n.description!=='string'))return false;
    if(!Array.isArray(s.log)||s.log.length>50||s.log.some(x=>typeof x!=='string'||x.length>1000)||typeof s.message!=='string'||s.message.length>2000)return false;
    if(!validCards(s.reward,3)||!validCards(s.shop,3))return false;
    const issued=[...s.deck,...s.reward,...s.shop];
    if(new Set(issued.map(c=>c.uid)).size!==issued.length||issued.some(c=>Number(c.uid.slice(1))>=s.nextUid||(CARDS[c.id].locked&&!s.meta.unlocked.includes(c.id))))return false;
    if(s.screen==='result'){if(!['win','loss'].includes(s.result)||s.meta.runs<1||(s.result==='loss'&&s.hp!==0)||(s.result==='win'&&(s.floor!==8||s.meta.wins<1)))return false;}
    else if(s.hp===0)return false;
    if(s.screen==='battle'||s.battle!==null){
      const b=s.battle;if(!b||!int(b.energy,0,1000)||!int(b.turn,1,10000)||!validStatus(b)||!['battle','elite','boss'].includes(b.kind))return false;
      if(!b.powers||typeof b.powers!=='object'||Array.isArray(b.powers)||Object.keys(b.powers).some(k=>!['focus','fortify','crown','block'].includes(k)||!int(b.powers[k],0,100000)))return false;
      if(!['hand','draw','discard','exhaust'].every(k=>validCards(b[k],100))||b.hand.length>10)return false;
      const cards=[...b.hand,...b.draw,...b.discard,...b.exhaust];
      if(cards.length!==s.deck.length||new Set(cards.map(c=>c.uid)).size!==cards.length||cards.some(c=>!s.deck.some(d=>d.uid===c.uid&&d.id===c.id&&d.upgraded===c.upgraded)))return false;
      if(!Array.isArray(b.enemies)||b.enemies.length<1||b.enemies.length>3||b.enemies.some(e=>!e||!Object.prototype.hasOwnProperty.call(ENEMIES,e.id)||typeof e.uid!=='string'||typeof e.name!=='string'||!int(e.maxHp,1,10000)||!int(e.hp,0,e.maxHp)||!validStatus(e)||!e.intent||!['attack','defend','poison','debuff','strength'].includes(e.intent.type)||!int(e.intent.amount,0,100000)||!int(e.intent.hits,1,10)||typeof e.intent.label!=='string'))return false;
      if(s.screen==='battle'&&b.enemies.every(e=>e.hp===0))return false;
    }
    return true;
  }
  function deserialize(raw) {
    if(typeof raw!=='string'||raw.length>300000)return null;
    try {
      const s=JSON.parse(raw,(key,value)=>{if(key==='__proto__'||key==='constructor'||key==='prototype')throw new Error('Unsafe key');return value;});
      if(s&&typeof s==='object'&&s.version===1&&validProgression(s.meta,true)){
        if(s.meta.dust===undefined)s.meta.dust=0;
        if(s.meta.talents===undefined)s.meta.talents={vitality:0,wealth:0,insight:0};
        if(s.lastDust===undefined)s.lastDust=0;
      }
      return validState(s)?s:null;
    }catch(_){return null;}
  }
  function serialize(s){return validState(s)?JSON.stringify(s):'';}
  return Object.freeze({CARDS,ENEMIES,COSTS,TALENTS,normalizeMeta,upgradeTalent,newRun,dispatch,resolveAction,cardInfo,describeCard:cardInfo,enemyActionInfo,enemyMoves,serialize,deserialize});
}));
