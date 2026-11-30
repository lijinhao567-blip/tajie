(function () {
  'use strict';
  const KEY = 'tajie.run.v1', META = 'tajie.meta.v1';
  const $ = id => document.getElementById(id);
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  let state = null, selected = null, menu = true, overlay = null, storageError = false;
  let busy = false, notice = null;
  let meta = {unlocked:[],wins:0,runs:0};
  try {
    const raw = JSON.parse(localStorage.getItem(META) || 'null');
    if (raw && Array.isArray(raw.unlocked)) meta = raw;
    state = Tower.deserialize(localStorage.getItem(KEY));
    if (state) meta = state.meta;
  } catch (_) { storageError = true; }
  meta=Tower.normalizeMeta(meta);
  const types = {attack:'攻击',defense:'防御',skill:'技能',power:'强化'};
  const glyphs = {attack:'斩',defense:'御',skill:'诀',power:'印'};
  const nodeGlyphs = {battle:'战',elite:'煞',shop:'市',rest:'息',event:'缘',boss:'劫'};
  const chapters = ['入塔','风过回廊','石门深处','镇塔之劫','暗潮初起','万籁归寂','最后的灯火','界主残影'];
  const artwork = Object.assign({
    hero:'art/characters/hero.png',puppet:'art/characters/puppet.png',
    crow:'art/characters/crow.png',guard:'art/characters/guard.png',
    priest:'art/characters/priest.png',warden:'art/characters/warden.png',
    shade:'art/characters/shade.png',title:'art/backgrounds/title.png',
    battle:'art/backgrounds/battle.png',boss:'art/backgrounds/boss.png',
    rest:'art/backgrounds/rest.png',shop:'art/backgrounds/shop.png',
    event:'art/backgrounds/event.png'
  },window.TOWER_ART || {});
  function save() {
    try { localStorage.setItem(KEY,Tower.serialize(state)); localStorage.setItem(META,JSON.stringify(state.meta)); storageError=false; }
    catch (_) { storageError = true; }
  }
  function fresh() {
    const seed = window.crypto && crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0] : Date.now() >>> 0;
    state = Tower.newRun(seed, meta); selected = null; menu = false; overlay = null; notice = null;
    $('fx-layer').innerHTML='';save(); render();
  }
  function reducedMotion() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function actorElement(target) {
    return target === 'player' ? $('app').querySelector('.wanderer') : Array.from($('app').querySelectorAll('[data-target]')).find(el=>el.dataset.target===target);
  }
  function floatText(target, text, tone) {
    const actor = actorElement(target);
    if (!actor) return;
    const rect = actor.getBoundingClientRect(), popup = document.createElement('span');
    const offset = $('fx-layer').querySelectorAll('[data-actor="'+target+'"]').length % 3;
    popup.className = 'fx-popup '+tone; popup.dataset.actor = target; popup.textContent = text;
    popup.style.left = (rect.left+rect.width/2)+'px';
    popup.style.top = (rect.top+rect.height*.34+offset*22)+'px';
    $('fx-layer').appendChild(popup);
    setTimeout(()=>popup.remove(),750);
  }
  function moveActor(target, kind) {
    if (reducedMotion()) return;
    const actor=actorElement(target), image=actor && actor.querySelector('img');
    if (!image || typeof image.animate !== 'function') return;
    const x=kind==='attack'?(target==='player'?12:-12):4;
    image.animate([{transform:'translateX(0)',opacity:1},{transform:'translateX('+x+'px)',opacity:kind==='hit'?.45:1},{transform:'translateX(0)',opacity:1}],{duration:180,easing:'ease-out'});
  }
  function present(event) {
    if(event.kind==='card')TowerAudio.effect('card');
    if(event.kind==='enemy')TowerAudio.effect('enemy');
    if(event.kind==='hit'){if(event.amount>0)TowerAudio.effect('hit');if(event.blocked>0)TowerAudio.effect('block');}
    if(event.kind==='poison')TowerAudio.effect('poison');
    if(event.kind==='gain')TowerAudio.effect(/能力|力量/.test(event.label)?'power':'buff');
    $('combat-cue').textContent=event.label; $('combat-cue').hidden=false;
    $('announcer').textContent=event.label;
    if(event.kind==='card'&&Tower.CARDS[event.cardId].type==='attack')moveActor('player','attack');
    if(event.kind==='enemy'&&event.state.battle.enemies.find(e=>e.uid===event.source).intent.type==='attack')moveActor(event.source,'attack');
    if(event.kind==='hit'){
      if(event.amount>0){floatText(event.target,'−'+event.amount,'damage');moveActor(event.target,'hit');}
      if(event.blocked>0)floatText(event.target,'格挡 '+event.blocked,'blocked');
    }
    if(event.kind==='poison'){floatText(event.target,'中毒 −'+event.amount,'poison');moveActor(event.target,'hit');}
    if(event.kind==='gain')floatText(event.target,event.label,'gain');
  }
  function showNotice(text) {
    TowerAudio.effect('error');
    notice={text,tone:'warning'}; render(); $('announcer').textContent=text;
  }
  async function act(action) {
    if(busy)return;
    const before=state, result=Tower.resolveAction(state,action), finalState=result.state;
    if(finalState===before){showNotice('当前操作无法执行，请检查目标或资源。');return;}
    if(action.type==='buy')TowerAudio.effect('coin');
    // Commit once, before transient display snapshots; reload can never replay damage.
    state=finalState;meta=state.meta;selected=null;notice=null;save();
    busy=result.events.length>0;
    try {
      for(const event of result.events){
        state=event.state;render();present(event);
        if(!reducedMotion()&&!document.hidden)await new Promise(resolve=>setTimeout(resolve,event.kind==='enemy'?200:event.kind==='card'?110:150));
      }
    } finally {
      state=finalState;busy=false;
      const last=result.events[result.events.length-1];
      if(last)notice={text:state.message||last.label,tone:'normal'};
      $('combat-cue').hidden=true;render();
      $('announcer').textContent=notice?notice.text:state.message||'';
      if(before.screen!==state.screen){$('fx-layer').innerHTML='';window.scrollTo(0,0);}
      if(before.screen!=='result'&&state.screen==='result')TowerAudio.effect(state.result==='win'?'win':'loss');
    }
  }
  function button(text, data, cls, disabled) {
    return '<button class="'+(cls || '')+'" '+(disabled?'disabled ':'')+data+'>'+text+'</button>';
  }
  function info(card) { return Tower.cardInfo(card); }
  function cardArtwork(id) { return (window.TOWER_ART||{})['card-'+id] || 'art/cards/'+id+'.webp'; }
  function cardHTML(card, mode, index) {
    const c = info(card), isLocked = c.locked && !meta.unlocked.includes(card.id);
    const picked = selected === card.uid;
    const disabled = mode==='hand' && c.cost > state.battle.energy;
    let attr = 'data-card="'+esc(card.uid)+'" data-mode="'+mode+'"';
    if (index != null) attr += ' data-index="'+index+'"';
    return '<button class="playing-card '+esc(c.type)+(picked?' selected':'')+(disabled?' unaffordable':'')+'" '+attr+' '+(disabled?'data-unaffordable="true" title="能量不足，点击查看所需能量" ':'')+' aria-pressed="'+picked+'">'+
      '<span class="card-top"><span class="cost" aria-label="能量 '+c.cost+'">'+c.cost+'</span><span>'+esc(types[c.type] || '技能')+'</span></span>'+
      '<strong class="card-name">'+esc(c.name)+(card.upgraded?'<sup>＋</sup>':'')+'</strong>'+
      '<span class="card-art"><img src="'+esc(cardArtwork(card.id))+'" alt="" loading="lazy" decoding="async"></span>'+
      '<span class="card-description">'+esc(c.description)+'</span>'+
      '<span class="card-foot">'+(mode==='reward'?'选入牌组':mode==='shop'?'45 金币':mode==='collection'?(isLocked?'通关后解锁':'已收录'):mode==='upgrade'?(card.upgraded?'已强化':'点击强化'):mode==='remove'?'点击移除':disabled?'能量不足':picked?'点击敌人出牌':'')+'</span></button>';
  }
  function header() {
    return '<header class="topbar"><button class="wordmark" data-action="pause">塔界 <span>一念登塔</span></button><div class="run-stats"><span title="生命">生命 <b class="life">'+state.hp+'</b><small> / '+state.maxHp+'</small></span><span>金币 <b class="gold">'+state.gold+'</b></span><button data-action="deck">牌组 <b>'+state.deck.length+'</b></button><button data-action="audio" aria-label="声音设置">♫</button><button data-action="pause" aria-label="暂停菜单">Ⅱ</button></div></header>';
  }
  function menuHTML() {
    return '<main class="title-screen"><div class="title-copy"><span class="title-stamp">单机 · 卡牌 · 探塔</span><h1>塔界</h1><p class="title-subtitle">八重浮屠，一念生灭。</p><p class="title-description">以手中之牌，破眼前之局。<br>在塔的尽头，寻回自己的答案。</p><div class="title-actions">'+
    (state && state.screen!=='result'?button('继续探塔 <span>第 '+state.floor+' 层</span>','data-action="resume"','primary'):button('开始探塔 <span>踏入第一层 →</span>','data-action="new"','primary'))+
    (state && state.screen!=='result'?button('重新开始','data-action="confirmNew"','quiet'):'')+
    button('修行 · '+meta.dust,'data-action="growth"','quiet')+button('声音','data-action="audio"','quiet')+button('牌谱','data-action="collection"','quiet')+button('游玩说明','data-action="help"','quiet')+'</div><p class="title-note">离线游玩 · 自动存档 · 每局约 15–25 分钟</p></div><footer class="title-footer"><span>塔界 · 初行篇</span><span>v0.2.0</span></footer></main>';
  }
  function mapHTML() {
    const nodes = state.nodes || [];
    return '<main class="map-screen"><section class="map-intro"><span class="section-label">第 '+state.floor+' 层 / 共 8 层</span><h1>'+chapters[state.floor-1]+'</h1><p>每一次选择，都让此行不同。</p><div class="route">'+Array.from({length:8},(_,i)=>'<span class="'+(i+1<state.floor?'passed':i+1===state.floor?'current':'')+'">'+(i===3||i===7?'劫':i+1)+'</span>').join('<i></i>')+'</div><p class="route-note">第四层 · 镇塔者　　第八层 · 界主残影</p></section><section class="node-choices" aria-label="选择下一处地点">'+nodes.map(n=>'<button class="node-choice '+esc(n.type)+'" data-node="'+esc(n.id)+'"><span class="node-icon">'+esc(nodeGlyphs[n.type]||'战')+'</span><span class="node-copy"><strong>'+esc(n.name)+'</strong><span>'+esc(n.description||'准备好，踏入下一段旅程。')+'</span></span><span class="node-arrow">→</span></button>').join('')+'</section><p class="map-advice">生命会在战斗之间保留。留意休息处，也别错过强化牌组的机会。</p></main>';
  }
  function intentText(i) { return i.label + (i.type === 'attack' ? ' ' + Math.floor(i.amount * (state.battle.vulnerable > 0 ? 1.5 : 1)) + (i.hits > 1 ? ' × ' + i.hits : '') : ' +' + i.amount); }
  function enemyShape(id) {
    return '<img src="'+esc(artwork[id])+'" alt="" draggable="false" decoding="async">';
  }
  function statuses(who) {
    return [who.block?['格挡 '+who.block,'抵消本回合攻击伤害，回合开始时重置。']:null,who.strength?['力量 '+who.strength,'每次攻击增加 '+who.strength+' 点伤害。']:null,who.vulnerable?['易伤 '+who.vulnerable,'受到攻击伤害增加50%，剩余 '+who.vulnerable+' 回合。']:null,who.poison?['中毒 '+who.poison,'行动结束扣除 '+who.poison+' 生命，无视格挡，然后减少1层。']:null].filter(Boolean).map(s=>'<span title="'+esc(s[1])+'">'+esc(s[0])+'</span>').join('');
  }
  function powerTags(b) {
    return '<div class="power-tags" aria-label="本场持续能力">'+Object.keys(b.powers).filter(id=>Tower.CARDS[id]&&b.powers[id]>0).map(id=>{
      const descriptions=Array.from(new Set(b.exhaust.filter(c=>c.id===id).map(c=>info(c).description))).join('；');
      return '<span title="'+esc(descriptions)+'">'+esc(Tower.CARDS[id].name)+' ×'+b.powers[id]+'</span>';
    }).join('')+'</div>';
  }
  function battleHTML() {
    const b=state.battle,c=b.hand.find(c=>c.uid===selected);
    const enemies=b.enemies.map(e=>{
      const move=Tower.enemyActionInfo(state,e.uid);
      return '<div class="enemy-unit"><button class="move-button" data-inspect="'+esc(e.uid)+'" title="'+esc(move.description)+'" aria-label="查看'+esc(e.name)+'招式"><span class="intent '+esc(e.intent.type)+'">'+esc(intentText(e.intent))+'</span><small>点击查看招式效果</small></button><button class="enemy '+(selected?'targetable':'')+(e.hp<=0?' defeated':'')+'" data-target="'+esc(e.uid)+'" '+(e.hp<=0?'disabled':'')+' aria-label="'+esc(e.name)+'，生命'+e.hp+'，'+esc(intentText(e.intent))+'">'+(selected?'<span class="target-hint">选择目标 ↓</span>':'')+'<span class="enemy-art">'+enemyShape(e.id)+'</span><strong>'+esc(e.name)+'</strong><span class="hp-track"><i style="width:'+Math.max(0,100*e.hp/e.maxHp)+'%"></i></span><span class="enemy-health">'+e.hp+' / '+e.maxHp+'</span><span class="status-tags">'+statuses(e)+'</span></button></div>';
    }).join('');
    return '<main class="battle-screen"><div class="battle-caption"><span>第 '+state.floor+' 层 · '+chapters[state.floor-1]+'</span><span>第 '+b.turn+' 回合</span></div><section class="arena"><div class="wanderer"><img class="hero-art" src="'+esc(artwork.hero)+'" alt="" draggable="false" decoding="async"><strong>无名行者</strong><div class="status-tags">'+statuses(b)+'</div>'+powerTags(b)+'</div><div class="enemies">'+enemies+'</div><div class="battle-journal" aria-label="最近战报"><strong>战报</strong>'+(state.log||[]).slice(-3).map(s=>'<p>'+esc(s)+'</p>').join('')+'</div></section><section class="hand-zone"><div class="hand-toolbar"><div class="energy-orb"><b>'+b.energy+'</b><small>能量</small></div><p>'+(c?'已选「'+esc(info(c).name)+'」，点击敌人施放。':'点击手牌施放；攻击牌需再点击敌人。')+'</p>'+(selected?button('取消选择','data-action="cancelTarget"','cancel-target'):'')+'<div class="pile-count"><button data-action="drawPile">抽牌 '+b.draw.length+'</button><button data-action="discardPile">弃牌 '+b.discard.length+'</button></div></div><div class="hand-cards" aria-label="手牌">'+b.hand.map(c=>cardHTML(c,'hand')).join('')+(b.hand.length?'':'<p class="empty-hand">手牌已用尽，结束回合后抽取新牌。</p>')+'</div><button class="end-turn primary" data-action="endTurn">结束回合 <span>敌人行动 →</span></button></section></main>';
  }
  function rewardHTML() {
    return '<main class="center-screen"><span class="section-label">此战已胜</span><h1>取一诀，续前路</h1><p>选择一张卡牌加入牌组，也可以保持精简。</p><div class="card-gallery">'+state.reward.map((c,i)=>cardHTML(c,'reward',i)).join('')+'</div>'+button('跳过奖励 →','data-action="skip"','quiet')+'</main>';
  }
  function nodePage() {
    if(state.screen==='shop')return '<main class="center-screen"><span class="section-label">塔中小市</span><h1>以金换一线生机</h1><p>购牌 45 金币 · 移除 40 金币 · 强化 50 金币</p><div class="card-gallery">'+state.shop.map((c,i)=>c?cardHTML(c,'shop',i):'<div class="sold">已售出</div>').join('')+'</div><div class="action-row">'+button('移除一张牌','data-action="removeMenu"','',state.gold<40)+button('强化一张牌','data-action="upgradeMenu"','',state.gold<50)+button('离开小市 →','data-action="leave"','primary')+'</div></main>';
    if(state.screen==='rest')return '<main class="sanctuary"><div class="sanctuary-mark" aria-hidden="true">息</div><div><span class="section-label">灯火尚温</span><h1>歇一息，再登塔</h1><p>休憩或修习，只能选择其一。</p><div class="rest-options">'+button('<strong>休憩</strong><span>恢复 18 点生命</span>','data-action="heal"','choice-button')+button('<strong>修习</strong><span>永久强化本局的一张卡牌</span>','data-action="upgradeMenu"','choice-button')+'</div>'+button('不作停留 →','data-action="leave"','quiet')+'</div></main>';
    return '<main class="sanctuary"><div class="sanctuary-mark" aria-hidden="true">缘</div><div><span class="section-label">塔中奇遇</span><h1>古井中的回声</h1><p>井底传来细碎的金石声。一碗清泉，或一把旧币，<br>你只能带走一样。</p><div class="rest-options">'+button('<strong>饮泉</strong><span>花费 15 金币，回复 12 生命</span>','data-event="heal"','choice-button')+button('<strong>捞取旧币</strong><span>消耗 6 生命，获得 35 金币</span>','data-event="gold"','choice-button')+'</div>'+button('安静离开 →','data-event="leave"','quiet')+'</div></main>';
  }
  function resultHTML() {
    const win=state.result==='win';
    return '<main class="result-screen"><div class="result-seal">'+(win?'破界':'归寂')+'</div><span class="section-label">'+(win?'第八层 · 云开雾散':'第 '+state.floor+' 层 · 此行已尽')+'</span><h1>'+(win?'塔外，天光正好。':'灯火熄了，路还在。')+'</h1><p>'+(win?'你已击破界主残影。下一次入塔，会有新的可能。':'带着这次的经验，再来一次。本次获得的界尘可以用于山门修行，让下一次探塔更从容。')+'</p>'+((state.lastUnlocks||[]).length?'<div class="unlock-note">新收录 · '+state.lastUnlocks.map(id=>esc(Tower.CARDS[id].name)).join(' / ')+'</div>':'')+'<div class="dust-reward">本局获得界尘 <b>+'+(state.lastDust||0)+'</b> · 累计可用 <b>'+meta.dust+'</b></div><div class="run-summary"><span>抵达 <b>'+state.floor+' / 8</b> 层</span><span>牌组 <b>'+state.deck.length+'</b> 张</span><span>金币 <b>'+state.gold+'</b></span></div><div class="action-row">'+button('再探一次 →','data-action="new"','primary')+button('山门修行','data-action="growth"','quiet')+button('返回山门','data-action="home"','quiet')+'</div></main>';
  }
  function audioPanel() {
    const s=TowerAudio.getSettings();
    return '<div class="audio-panel"><p>探塔、战斗与首领使用不同的乐曲。点击游戏按钮后播放，切换到其他标签页时暂停。</p><label>音乐音量 <output id="music-value">'+Math.round(s.music*100)+'%</output><input data-audio="music" type="range" min="0" max="100" value="'+Math.round(s.music*100)+'" aria-label="音乐音量"></label><label>音效音量 <output id="sfx-value">'+Math.round(s.sfx*100)+'%</output><input data-audio="sfx" type="range" min="0" max="100" value="'+Math.round(s.sfx*100)+'" aria-label="音效音量"></label>'+button(s.muted?'开启声音':'全部静音','data-action="mute"',s.muted?'primary':'')+'<p class="audio-note">设置会自动保存；静音开关同时控制音乐和音效。</p></div>';
  }
  function growthPanel() {
    return '<div class="growth-panel"><div class="dust-balance">可用界尘 <b>'+meta.dust+'</b></div><p>每局结束均可获得界尘。修行在下一局生效，每项都有上限。</p>'+Object.keys(Tower.TALENTS).map(id=>{
      const t=Tower.TALENTS[id],level=meta.talents[id],full=level>=t.max,cost=t.costs[level];
      return '<div class="talent-row"><div><strong>'+esc(t.name)+' <small>'+level+' / '+t.max+'</small></strong><p>'+esc(t.description)+'</p></div>'+button(full?'已修满':cost+' 界尘 · 修习','data-talent="'+id+'"',!full&&meta.dust>=cost?'primary':'',full||meta.dust<cost)+'</div>';
    }).join('')+'<p class="growth-note">当前上限：最大生命 +10、初始金币 +25、初始牌强化 2 张。每回合能量与抽牌数保持一致。</p></div>';
  }
  function learnTalent(id) {
    const upgraded=Tower.upgradeTalent(meta,id);if(upgraded===meta)return;
    meta=upgraded;
    if(state){state={...state,meta};save();}
    else try{localStorage.setItem(META,JSON.stringify(meta));}catch(_){storageError=true;}
    TowerAudio.effect('power');render();
  }
  function enemyPanel(enemy) {
    const current=Tower.enemyActionInfo(state,enemy.uid),moves=Tower.enemyMoves(state,enemy.uid);
    return '<div class="enemy-panel"><section class="current-move"><span>本回合行动 · 目标：'+esc(current.target)+'</span><h3>'+esc(current.name)+'</h3><p>'+esc(current.description)+'</p>'+(current.type==='attack'?'<div class="damage-preview"><span>每次伤害 <b>'+current.damagePerHit+'</b> × '+current.hits+'</span><span>当前格挡吸收 <b>'+current.blocked+'</b></span><span>预计损失生命 <b>'+current.predictedLoss+'</b></span></div>':'')+'</section><h3>它可能使用的招式</h3><div class="move-list">'+moves.map(m=>'<div><strong>'+esc(m.name)+' <small>→ '+esc(m.target)+'</small></strong><p>'+esc(m.description)+'</p></div>').join('')+'</div><p class="move-note">敌方按招式循环行动；攻击预估已考虑当前易伤、格挡和剩余生命。你的出牌可能改变预估结果。</p></div>';
  }
  function overlayHTML() {
    if(!overlay)return '';
    let title='', content='';
    if(overlay==='audio'){title='声音设置';content=audioPanel();}
    else if(overlay==='growth'){title='山门修行';content=growthPanel();}
    else if(overlay.startsWith('enemy:')){const enemy=state.battle.enemies.find(e=>e.uid===overlay.slice(6));title=enemy.name+' · 招式';content=enemyPanel(enemy);}
    else if(overlay==='pause') { title='暂歇片刻'; content='<p>此行的每一步，都会自动保存。</p><div class="menu-stack">'+button('继续探塔','data-action="close"','primary')+button('游玩说明','data-action="help"','')+button('声音设置','data-action="audio"','')+button('山门修行','data-action="growth"','')+button('返回山门','data-action="home"','')+button('放弃本局，重新开始','data-action="confirmNew"','danger')+'</div>'; }
    else if(overlay==='confirmNew'){ title='重新入塔？'; content='<p>当前探塔进度将被替换，已解锁的卡牌仍会保留。</p><div class="action-row">'+button('重新开始','data-action="new"','primary')+button('保留当前进度','data-action="close"','')+'</div>'; }
    else if(overlay==='help') { title='初入塔界';content='<div class="help-copy"><p>每回合有 <b>3 点能量</b>，抽取 <b>5 张牌</b>。点选攻击牌，再点击敌人；其余牌点击后直接生效。</p><p>敌人头顶显示下一步意图。格挡抵消本回合伤害，未使用的格挡与能量不会保留。结束回合时，未打出的手牌进入弃牌堆。</p><p><b>力量</b>增加每次攻击伤害；<b>易伤</b>使承受的攻击伤害变为 1.5 倍；<b>中毒</b>在行动结束后扣血并减少一层，无视格挡。</p><p>塔共八层，第四层和第八层为 Boss。战斗后选牌，休息处疗伤或强化，小市可以买牌、删牌和强化。强化牌在本场战斗持续生效。</p><p>随时可以返回山门再继续。首次通关会解锁三张新牌。每次结算获得界尘，可在山门修行中提升有上限的初始属性；已开始的本局不受影响。</p></div>'; }
    else {
      const mode=overlay==='upgrade'?'upgrade':overlay==='remove'?'remove':overlay==='collection'?'collection':'view';
      let cards = overlay==='collection'?Object.keys(Tower.CARDS).map(id=>({id,upgraded:false})):overlay==='draw'?state.battle.draw:overlay==='discard'?state.battle.discard:state.deck;
      if(overlay==='upgrade')cards=cards.filter(c=>!c.upgraded);
      if(overlay==='collection') cards=cards.filter(c=>!Tower.CARDS[c.id].locked || meta.unlocked.includes(c.id));
      title = ({upgrade:'选择要强化的卡牌',remove:'选择要移除的卡牌',collection:'已收录牌谱',draw:'抽牌堆',discard:'弃牌堆',deck:'当前牌组'})[overlay];
      content = '<p>'+(overlay==='draw'?'仅展示剩余卡牌，不透露抽取顺序。':overlay==='upgrade'?'强化后在本局内持续保留；每张牌只能强化一次。':overlay==='collection'?'首次通关可额外收录三张卡牌。':'')+'</p><div class="collection-grid">'+cards.slice().sort((a,b)=>a.id.localeCompare(b.id)).map(c=>cardHTML(c,mode)).join('')+'</div>'+(cards.length?'':'<p>这里暂时没有卡牌。</p>');
    }
    return '<div class="overlay-shade"><section class="modal" role="dialog" aria-modal="true" aria-label="'+title+'"><div class="modal-heading"><h2>'+title+'</h2><button data-action="close" aria-label="关闭">×</button></div>'+content+'</section></div>';
  }
  function render() {
    const scene = menu ? 'title' : state.screen === 'battle' && state.battle.kind === 'boss' ? 'boss' : state.screen;
    const backdrop = ({map:'title',reward:'battle',result:'title'})[scene] || scene;
    TowerAudio.setScene(scene);
    $('app').dataset.scene = scene;
    $('app').dataset.busy = String(busy);
    $('app').setAttribute('aria-busy',String(busy));
    $('app').style.setProperty('--scene-image','url("'+artwork[backdrop]+'")');
    let body = menu?menuHTML():header()+(state.screen==='map'?mapHTML():state.screen==='battle'?battleHTML():state.screen==='reward'?rewardHTML():state.screen==='result'?resultHTML():nodePage());
    if (!menu) body += '<div class="message-strip '+(notice&&notice.tone==='warning'?'warning':'')+'" role="status">'+esc(notice?notice.text:state.message||'')+'</div>';
    if(storageError)body += '<p class="save-warning" role="alert">无法保存进度，请确认设备有可用空间。</p>';
    $('app').innerHTML=body+overlayHTML()+'<div class="rotate-note">横屏游玩，体验更佳。</div>';
    if(busy)$('app').querySelectorAll('button').forEach(button=>button.disabled=true);
    if(overlay) { const first=$('app').querySelector('.modal button');if(first)first.focus(); }
  }
  $('app').addEventListener('click',function(e){
    if(busy)return;
    const el=e.target.closest('button'); if(!el||el.disabled)return;
    TowerAudio.effect('click');
    if(el.dataset.inspect){overlay='enemy:'+el.dataset.inspect;return render();}
    if(el.dataset.talent)return learnTalent(el.dataset.talent);
    if(el.dataset.node) return act({type:'enter',nodeId:el.dataset.node});
    if(el.dataset.target && selected) return act({type:'play',uid:selected,targetUid:el.dataset.target});
    if(el.dataset.event) return act({type:'event',choice:el.dataset.event});
    if(el.dataset.mode) {
      const mode=el.dataset.mode, uid=el.dataset.card;
      if(mode==='hand') {
        const card=state.battle.hand.find(c=>String(c.uid)===uid); if(!card)return;
        if(info(card).cost>state.battle.energy){showNotice('能量不足：需要 '+info(card).cost+' 点，当前 '+state.battle.energy+' 点。');return;}
        notice=null;
        if(info(card).target==='enemy') { selected=selected===card.uid?null:card.uid;render(); }
        else act({type:'play',uid:card.uid});
      }
      if(mode==='reward')act({type:'reward',index:Number(el.dataset.index)});
      if(mode==='shop')act({type:'buy',index:Number(el.dataset.index)});
      if(mode==='upgrade'||mode==='remove') { const card=state.deck.find(c=>String(c.uid)===uid);overlay=null;act({type:mode,uid:card.uid});}
      return;
    }
    const a=el.dataset.action;
    if(a==='mute'){const settings=TowerAudio.getSettings();TowerAudio.setSettings({muted:!settings.muted});return render();}
    if(a==='cancelTarget'){selected=null;notice=null;return render();}
    if(a==='new')return fresh();
    if(a==='resume'){menu=false;return render();}
    if(a==='home'){menu=true;overlay=null;return render();}
    if(a==='confirmNew'){overlay=a;return render();}
    if(a==='close'){overlay=null;return render();}
    if(a==='skip')return act({type:'reward',index:-1});
    if(a==='endTurn'||a==='heal'||a==='leave')return act({type:a});
    if(a==='removeMenu')overlay='remove';
    else if(a==='upgradeMenu')overlay='upgrade';
    else if(a==='drawPile')overlay='draw';
    else if(a==='discardPile')overlay='discard';
    else overlay=a;
    render();
  });
  $('app').addEventListener('input',e=>{
    const key=e.target.dataset.audio;if(!key)return;
    TowerAudio.setSettings({[key]:Number(e.target.value)/100});
    $(key+'-value').textContent=e.target.value+'%';
  });
  document.addEventListener('keydown',e=>{
    if(busy)return;
    if(e.key==='Escape'){if(selected){selected=null;notice=null;}else overlay=overlay?null:(!menu?'pause':null);render();}
    if(e.key==='Tab'&&overlay){
      const items=[...$('app').querySelectorAll('.modal button:not(:disabled)')];
      if(!items.length)return;
      if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items[items.length-1].focus();}
      else if(!e.shiftKey&&document.activeElement===items[items.length-1]){e.preventDefault();items[0].focus();}
    }
  });
  render();
})();

