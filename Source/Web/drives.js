// SPDX-License-Identifier: MIT
// Drives: a control that moves by itself. The music, a wave, or a recorded hand or MIDI knob sets the
// value at every moment, so the preview, exports and wallpapers all show the same movement.
(function(root){'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(+v)?+v:a));
const layer=(key,label,min,max,scale=1)=>({area:'layer',key,label,min,max,scale}),finish=(key,label)=>({area:'finish',key,label,min:0,max:1,scale:1}),visual=(key,label)=>({area:'visual',key,label,min:0,max:1,scale:1});
// Named after the control that owns each value, so the panel can put a button beside it.
const targets={
 size:layer('size','Size',1,300,100),x:layer('x','X',-100,200,100),y:layer('y','Y',-100,200,100),rotation:layer('rotation','Rotation',-360,360),opacity:layer('opacity','Opacity',0,1),
 density:layer('density','Density',0,1),detail:layer('detail','Detail',0,1),depth:layer('depth','Depth',0,1),turbulence:layer('turbulence','Turbulence',0,1),gradient:layer('gradient','Colour blend',0,1),perspectiveX:layer('perspectiveX','Vanishing point across',0,100,100),perspectiveY:layer('perspectiveY','Vanishing point down',0,100,100),amount:layer('amount','Movement strength',0,1),
 fxgrain:finish('grain','Grain'),fxscanlines:finish('scanlines','Scan lines'),fxhalftone:finish('halftone','Halftone'),fxseparation:finish('separation','Colour separation'),fxvignette:finish('vignette','Dark corners'),fxglow:finish('glow','Glow'),
 'exp-density':visual('density','Scene density'),'exp-glow':visual('glow','Scene light'),'exp-distortion':visual('distortion','Scene curves'),'exp-drift':visual('drift','Camera drift'),'exp-trails':visual('trails','Trails'),'exp-opacity':visual('opacity','Scene opacity'),'exp-reaction':visual('reaction','Scene reaction')
};
const sources={bass:'Bass',energy:'Loudness',treble:'Treble',beat:'Beat',kick:'Kick hits',snare:'Snare hits',fill:'Fill hits',wave:'A wave',hand:'Your hand or a MIDI knob'};
const waves={sine:'Smooth',triangle:'Even',saw:'Rise and drop',fall:'Drop and fade',square:'On and off',steps:'Random steps',wander:'Wander'};
function normalise(list){
 if(list===undefined||list===null)return [];if(!Array.isArray(list)||list.length>48)throw Error('Use up to 48 moving controls.');const seen=new Set();
 return list.filter(d=>d&&targets[d.target]).map((d,i)=>{
  const t=targets[d.target];let id=String(d.id||'drive-'+i).slice(0,80);while(seen.has(id))id+='-'+i;seen.add(id);
  const points=(Array.isArray(d.points)?d.points:[]).filter(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)).slice(0,20000).map(p=>[clamp(p[0],0,600),clamp(p[1],0,1)]).sort((a,b)=>a[0]-b[0]);
  return {id,enabled:d.enabled!==false,target:d.target,scope:t.area==='layer'?String(d.scope||'visuals').slice(0,100):'all',source:Object.hasOwn(sources,d.source)?d.source:'bass',low:clamp(d.low??t.min,t.min,t.max),high:clamp(d.high??t.max,t.min,t.max),wave:Object.hasOwn(waves,d.wave)?d.wave:'sine',beats:clamp(d.beats??4,.25,128),phase:clamp(d.phase??0,0,1),smooth:clamp(d.smooth??.15,0,1),division:[1,2,4,8,16].includes(d.division)?d.division:1,rest:clamp(d.rest??.5,0,1),points,midi:d.midi&&Number.isInteger(d.midi.number)&&['knob','note'].includes(d.midi.kind)?{kind:d.midi.kind,channel:clamp(d.midi.channel,0,15)|0,number:clamp(d.midi.number,0,127)|0}:null};
 });
}
const dice=n=>{let h=Math.imul(n|0,374761393)^668265263;h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967295};
function wave(kind,x){
 const f=x-Math.floor(x),n=Math.floor(x);
 switch(kind){case 'triangle':return 1-Math.abs(f*2-1);case 'saw':return f;case 'fall':return (1-f)**2;case 'square':return f<.5?1:0;case 'steps':return dice(n);case 'wander':{const k=f*f*(3-2*f);return dice(n)*(1-k)+dice(n+1)*k}default:return .5-.5*Math.cos(f*Math.PI*2)}
}
function drawn(points,t,rest){
 if(!points.length)return rest;if(t<=points[0][0])return points[0][1];let lo=0,hi=points.length;while(lo<hi){const m=lo+hi>>1;if(points[m][0]<=t)lo=m+1;else hi=m}
 const a=points[lo-1],b=points[lo];return b?a[1]+(b[1]-a[1])*(t-a[0])/Math.max(1e-6,b[0]-a[0]):a[1];
}
// How far between low and high a drive sits at a moment, from 0 to 1.
function level(p,d,t,Music=root.PulseMusicControls){
 if(d.source==='wave'){const beat=60/(p.bpm||120);let beats=d.beats;
  // A looping film always holds whole turns, so its last frame meets its first.
  if(p.loop&&p.duration>0)beats=p.duration/beat/Math.max(1,Math.round(p.duration/beat/beats));const x=(t-(p.beatOffset||0))/(beat*beats)+d.phase;
  if(p.loop&&(d.wave==='steps'||d.wave==='wander')){const turns=Math.max(1,Math.round(p.duration/beat/beats)),wrap=v=>(v%turns+turns)%turns,n=Math.floor(x),f=x-n,k=f*f*(3-2*f);return d.wave==='steps'?dice(wrap(n)):dice(wrap(n))*(1-k)+dice(wrap(n+1))*k}
  return wave(d.wave,x)}
 if(d.source==='hand')return drawn(d.points,t,d.rest);
 return clamp(Music.signal(p,t,{source:d.source,lane:'custom',attack:['bass','treble','energy'].includes(d.source)?d.smooth*.5:0,release:.06+d.smooth*1.2,division:d.division},Music.read(p)||{cues:[]}),0,1);
}
const value=(p,d,t,Music)=>d.low+(d.high-d.low)*(root.PulseDriveLive?.(d,p)??level(p,d,t,Music));
function apply(p,t,Music){
 if(!p.drives?.length)return p;const at=p.loop&&p.duration?((t%p.duration)+p.duration)%p.duration:t,on=p.drives.filter(d=>d.enabled&&targets[d.target]).map(d=>({...targets[d.target],scope:d.scope,to:value(p,d,at,Music)/targets[d.target].scale}));if(!on.length)return p;
 const pick=area=>on.filter(d=>d.area===area),layers=pick('layer'),visuals=pick('visual'),q={...p},put=(object,list)=>list.length&&object?Object.assign({...object},Object.fromEntries(list.map(d=>[d.key,d.to]))):object;
 if(pick('finish').length)q.finish=put(p.finish||{},pick('finish'));
 if(layers.length||visuals.length)q.scenes=p.scenes.map(s=>s.locked?s:{...s,experimental:!visuals.length||!s.experimental?s.experimental:{...put(s.experimental,visuals),...(s.experimental.stack?{stack:{...s.experimental.stack,layers:s.experimental.stack.layers.map(l=>({...l,settings:put(l.settings,visuals)}))}}:{})},layers:!layers.length?s.layers:s.layers.map(l=>l.locked?l:put(l,layers.filter(d=>d.scope===l.id||d.scope==='visuals'&&l.type!=='text')))});
 return q;
}
// Keeps the shape of a recorded move with as few points as possible.
function thin(points,slack=.012){
 if(points.length<3)return points.slice();const keep=new Uint8Array(points.length);keep[0]=keep[points.length-1]=1;const todo=[[0,points.length-1]];
 while(todo.length){const [a,b]=todo.pop();let far=-1,most=slack;for(let i=a+1;i<b;i++){const [t,v]=points[i],[s,u]=points[a],[e,w]=points[b],d=Math.abs(v-(u+(w-u)*(t-s)/Math.max(1e-6,e-s)));if(d>most){most=d;far=i}}if(far>=0){keep[far]=1;todo.push([a,far],[far,b])}}
 return points.filter((_,i)=>keep[i]);
}
const api={targets,sources,waves,normalise,wave,level,value,apply,thin};if(typeof module!=='undefined')module.exports=api;else root.PulseDrives=api;
})(typeof globalThis!=='undefined'?globalThis:this);
