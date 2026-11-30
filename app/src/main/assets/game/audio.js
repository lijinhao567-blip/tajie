(function(){
  'use strict';
  const KEY='tajie.audio.v1';
  let settings={music:.55,sfx:.7,muted:false},context=null,musicGain=null,sfxGain=null,currentSource=null;
  let desired='explore',generation=0,started=false;
  const cache=new Map(),noiseCache=new WeakMap();
  try{
    const s=JSON.parse(localStorage.getItem(KEY)||'null');
    if(s&&Number.isFinite(s.music)&&Number.isFinite(s.sfx))settings={music:Math.max(0,Math.min(1,s.music)),sfx:Math.max(0,Math.min(1,s.sfx)),muted:!!s.muted};
  }catch(_){}
  const hz=n=>440*Math.pow(2,(n-69)/12);
  function note(ctx,out,n,time,duration,volume,type){
    const gain=ctx.createGain(),osc=ctx.createOscillator();
    osc.type=type||'sine';osc.frequency.value=hz(n);
    gain.gain.setValueAtTime(.0001,time);gain.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),time+.012);
    gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
    osc.connect(gain);gain.connect(out);osc.start(time);osc.stop(time+duration+.02);
  }
  function noise(ctx,out,time,duration,volume,frequency){
    let buffer=noiseCache.get(ctx);
    if(!buffer){
      buffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
      const data=buffer.getChannelData(0);let seed=19;
      for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=seed/2147483648-1;}
      noiseCache.set(ctx,buffer);
    }
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    src.buffer=buffer;filter.type='bandpass';filter.frequency.value=frequency||1600;filter.Q.value=.8;
    gain.gain.setValueAtTime(Math.max(.0002,volume),time);gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
    src.connect(filter);filter.connect(gain);gain.connect(out);src.start(time);src.stop(time+duration);
  }
  function pluck(ctx,out,n,time,volume){
    note(ctx,out,n,time,1.1,volume,'triangle');
    note(ctx,out,n+12,time,.55,volume*.2,'sine');
    noise(ctx,out,time,.035,volume*.32,2400);
  }
  function flute(ctx,out,n,time,duration,volume){
    const osc=ctx.createOscillator(),vibrato=ctx.createOscillator(),vGain=ctx.createGain(),gain=ctx.createGain();
    osc.type='sine';osc.frequency.value=hz(n);vibrato.frequency.value=4.5;vGain.gain.value=2.5;
    vibrato.connect(vGain);vGain.connect(osc.frequency);
    gain.gain.setValueAtTime(.0001,time);gain.gain.exponentialRampToValueAtTime(volume,time+.09);
    gain.gain.setTargetAtTime(.0001,time+duration*.7,.08);
    osc.connect(gain);gain.connect(out);osc.start(time);vibrato.start(time);osc.stop(time+duration+.3);vibrato.stop(time+duration+.3);
    noise(ctx,out,time,duration,volume*.09,1200);
  }
  function drum(ctx,out,time,volume){
    const osc=ctx.createOscillator(),gain=ctx.createGain();osc.frequency.setValueAtTime(95,time);osc.frequency.exponentialRampToValueAtTime(42,time+.22);
    gain.gain.setValueAtTime(volume,time);gain.gain.exponentialRampToValueAtTime(.0001,time+.32);
    osc.connect(gain);gain.connect(out);osc.start(time);osc.stop(time+.35);
  }
  const themes={
    explore:{bpm:72,roots:[38,41,36,38,38,43,36,38],melody:[69,72,74,77,74,72,69,67,69,65,67,69,72,69,67,62]},
    battle:{bpm:96,roots:[38,38,41,36,38,43,36,38],melody:[74,77,81,77,74,72,69,72,74,77,74,69,67,69,72,74]},
    boss:{bpm:108,roots:[26,26,29,24,26,31,24,26],melody:[62,69,65,62,60,62,67,65,62,65,69,72,69,65,62,60]}
  };
  function compose(ctx,out,theme,seconds){
    const t=themes[theme]||themes.explore,beat=60/t.bpm;
    for(let bar=0;bar*4*beat<seconds;bar++){
      const start=bar*4*beat,root=t.roots[bar%8];
      for(const [offset,interval]of [[0,0],[1,7],[2,12],[3,7]]){
        const when=start+offset*beat;if(when>=seconds)continue;
        pluck(ctx,out,root+12+interval,when,theme==='explore'?.13:.16);
      }
      note(ctx,out,root,start,Math.min(4*beat,seconds-start),.11,'sine');
      const m=t.melody[(bar*2)%t.melody.length],n=t.melody[(bar*2+1)%t.melody.length];
      if(start+.5*beat<seconds)flute(ctx,out,m,start+.5*beat,1.35*beat,.085);
      if(start+2.5*beat<seconds)flute(ctx,out,n,start+2.5*beat,1.2*beat,.07);
      if(theme!=='explore'){
        for(const offset of [0,2])if(start+offset*beat<seconds)drum(ctx,out,start+offset*beat,theme==='boss'?.2:.11);
        for(const offset of [1,3])if(start+offset*beat<seconds)noise(ctx,out,start+offset*beat,.055,.075,1100);
      }
      if(theme==='boss')for(const offset of [.5,1.5,2.5,3.5])if(start+offset*beat<seconds)pluck(ctx,out,root+24,start+offset*beat,.07);
    }
  }
  async function renderPreview(theme,seconds){
    theme=themes[theme]?theme:'explore';
    const length=seconds||32*60/themes[theme].bpm;
    const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
    const ctx=new Offline(2,Math.ceil(22050*length),22050),out=ctx.createGain();
    out.gain.value=.6;out.connect(ctx.destination);compose(ctx,out,theme,length);
    out.gain.setValueAtTime(.6,Math.max(0,length-.12));out.gain.linearRampToValueAtTime(0,length);
    return ctx.startRendering();
  }
  function applyVolumes(){
    if(!context)return;
    const at=context.currentTime;
    musicGain.gain.setTargetAtTime(settings.muted?0:settings.music*.8,at,.04);
    sfxGain.gain.setTargetAtTime(settings.muted?0:settings.sfx*.65,at,.025);
  }
  async function changeTrack(){
    if(!context)return;
    const token=++generation,theme=desired;
    if(!cache.has(theme))cache.set(theme,renderPreview(theme));
    try{
      const buffer=await cache.get(theme);if(token!==generation||!context)return;
      const gain=context.createGain(),source=context.createBufferSource(),now=context.currentTime;
      gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(1,now+.45);gain.connect(musicGain);
      source.buffer=buffer;source.loop=true;source.connect(gain);source.start();
      source.onended=()=>{source.disconnect();gain.disconnect();};
      if(currentSource){
        currentSource.gain.gain.cancelScheduledValues(now);currentSource.gain.gain.setTargetAtTime(0,now,.08);
        currentSource.source.stop(now+.6);
      }
      currentSource={source,gain};
    }catch(_){cache.delete(theme);}
  }
  async function unlock(){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return false;
    if(!context){
      context=new Audio();musicGain=context.createGain();sfxGain=context.createGain();
      const compressor=context.createDynamicsCompressor();compressor.threshold.value=-16;compressor.ratio.value=4;
      musicGain.connect(compressor);sfxGain.connect(compressor);compressor.connect(context.destination);
      started=true;applyVolumes();changeTrack();
    }
    if(!settings.muted&&!document.hidden&&context.state!=='running')try{await context.resume();}catch(_){}
    return context.state==='running';
  }
  function setScene(scene){
    const next=scene==='boss'?'boss':scene==='battle'?'battle':'explore';
    if(next===desired)return;desired=next;changeTrack();
  }
  function effect(name){
    if(!context||context.state!=='running'||settings.muted)return false;
    const t=context.currentTime+.005;
    if(name==='hit'){noise(context,sfxGain,t,.14,.35,1800);drum(context,sfxGain,t,.18);}
    else if(name==='block'){note(context,sfxGain,86,t,.32,.16,'sine');note(context,sfxGain,93,t,.2,.07,'sine');}
    else if(name==='poison'){note(context,sfxGain,50,t,.3,.12,'triangle');noise(context,sfxGain,t,.22,.11,550);}
    else if(name==='power'||name==='win'){[74,77,81,name==='win'?86:81].forEach((n,i)=>pluck(context,sfxGain,n,t+i*.11,.12));}
    else if(name==='loss'){[69,65,62,50].forEach((n,i)=>note(context,sfxGain,n,t+i*.15,.6,.09,'sine'));}
    else if(name==='coin'){pluck(context,sfxGain,93,t,.13);pluck(context,sfxGain,98,t+.065,.1);}
    else if(name==='error'){note(context,sfxGain,50,t,.12,.1,'triangle');note(context,sfxGain,48,t+.12,.15,.1,'triangle');}
    else if(name==='card'){noise(context,sfxGain,t,.075,.12,2400);}
    else if(name==='enemy')drum(context,sfxGain,t,.1);
    else if(name==='buff')pluck(context,sfxGain,81,t,.085);
    else noise(context,sfxGain,t,.025,.07,1500);
    return true;
  }
  function setSettings(part){
    for(const key of ['music','sfx'])if(Number.isFinite(part[key]))settings[key]=Math.max(0,Math.min(1,part[key]));
    if(typeof part.muted==='boolean')settings.muted=part.muted;
    try{localStorage.setItem(KEY,JSON.stringify(settings));}catch(_){}
    applyVolumes();
    if(context){if(settings.muted)context.suspend().catch(()=>{});else unlock();}
    return {...settings};
  }
  document.addEventListener('pointerdown',unlock,{capture:true,once:true});
  document.addEventListener('keydown',unlock,{capture:true,once:true});
  document.addEventListener('visibilitychange',()=>{
    if(!context)return;if(document.hidden)context.suspend().catch(()=>{});else if(!settings.muted)unlock();
  });
  window.TowerAudio=Object.freeze({unlock,setScene,effect,setSettings,renderPreview,getSettings:()=>({...settings}),getStatus:()=>({started,scene:desired,contextState:context?context.state:'not-started',musicReady:!!currentSource})});
})();
