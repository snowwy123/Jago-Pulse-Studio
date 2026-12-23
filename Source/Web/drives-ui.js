// SPDX-License-Identifier: MIT
// The small wave button beside a control, the panel it opens, recording by hand and MIDI knobs.
(()=>{
const D=PulseDrives,by=id=>document.getElementById(id),icon='<svg class="i s" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12c2.5-8 5-8 7.500 0s5 8 7.500 0c.8-2.600 1.600-4 3-5"/></svg>';
const panel=document.createElement('section');panel.id='drivePanel';panel.className='fields';panel.hidden=true;panel.setAttribute('aria-label','Moving control');
panel.innerHTML='<div class="drive-head"><h2 id="driveName"></h2><button id="driveClose" aria-label="Close">×</button></div><canvas id="driveView" width="560" height="112"></canvas><label>Follows<select id="driveSource"></select></label><label id="driveScopeRow">Moves<select id="driveScope"><option value="one">This layer</option><option value="visuals">Every layer except text</option></select></label><div class="pair two"><label>From<input id="driveLow" type="number"></label><label>To<input id="driveHigh" type="number"></label></div><div data-drive="wave"><label>Shape<select id="driveWave"></select></label><label data-unit="beats">One turn<input id="driveBeats" type="number" min="0.25" max="128" step="0.25" data-soft="0.25,16"></label><label data-unit="%">Start point<input id="drivePhase" type="number" min="0" max="100"></label></div><div data-drive="beat"><label>On every<select id="driveDivision"><option value="1">Beat</option><option value="2">2 beats</option><option value="4">4 beats</option><option value="8">8 beats</option><option value="16">16 beats</option></select></label></div><div data-drive="music"><label data-unit="%">Softness<input id="driveSmooth" type="number" min="0" max="100"></label></div><div data-drive="hand"><label>Position <input id="driveFader" type="range" min="0" max="1" step="0.001"></label><div class="acts"><button id="driveRecord" class="btn">Record moves</button><button id="driveClear" class="btn">Clear moves</button><button id="driveLearn" class="btn">Use a MIDI knob…</button></div></div><p class="help" id="driveHelp" role="status"></p><div class="acts"><button id="driveSwitch" class="btn">Pause it</button><button id="driveRemove" class="btn">Remove</button></div>';
document.querySelector('main,#stage,.stage')?.append(panel);if(!panel.isConnected)document.body.append(panel);
for(const [id,list]of [['driveSource',D.sources],['driveWave',D.waves]])for(const [v,name]of Object.entries(list))by(id).add(new Option(name,v));
let openID=null,live=new Map(),recording=null,learning=false,midi=null,view=0;
const drives=()=>project.drives||[],current=()=>drives().find(d=>d.id===openID),scopeOf=target=>D.targets[target].area==='layer'?selected:'all';
const forControl=target=>drives().find(d=>d.target===target&&(d.scope===scopeOf(target)||d.scope==='visuals'&&layer()?.type!=='text'));
function edit(fn,step=true){const run=()=>{const next=structuredClone(drives());fn(next);project.drives=D.normalise(next)};if(step)change(run,false);else{run();mark();draw()}refresh()}
const patch=(values,step=true)=>edit(list=>Object.assign(list.find(d=>d.id===openID)||{},values),step);

/* ---------- The button beside each control ---------- */
const buttons=[];
for(const [id,target]of Object.entries(D.targets)){
 const input=by(id),label=input?.closest('label');if(!label||target.area==='visual')continue;const b=document.createElement('button');b.type='button';b.className='drive-button';b.innerHTML=icon;b.dataset.target=id;
 b.onpointerdown=e=>e.stopPropagation();b.onclick=e=>{e.preventDefault();e.stopPropagation();openFor(id)};label.classList.add('can-drive');label.append(b);buttons.push({b,label,id,target});
}
function openFor(target){
 if(exporting)return;const t=D.targets[target];let d=forControl(target);if(t.area==='layer'&&!selected)return;if(t.area==='layer'&&layer()?.locked)return status('Unlock this layer first.');
 if(!d){
  const now=t.area==='visual'?scene().experimental?.[t.key]??.5:Number(by(target).value),reach=(t.max-t.min)*(t.key==='rotation'?.06:t.scale===100&&t.key!=='size'?.05:t.key==='size'?.08:.35),low=Math.max(t.min,Math.min(t.max,now)),high=low+reach<=t.max?low+reach:low-reach;
  const tidy=v=>t.max-t.min>5?Math.round(v):Number(v.toFixed(2));
  d={id:'drive-'+crypto.randomUUID().slice(0,8),target,scope:scopeOf(target),source:project.analysis?'bass':'wave',low:tidy(low),high:tidy(high)};edit(list=>list.push(d));
 }
 openID=d.id;panel.hidden=false;refresh();by('driveSource').focus({preventScroll:true});
}
function close(){stopRecording();learning=false;openID=null;panel.hidden=true}
by('driveClose').onclick=close;panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();close()}});

/* ---------- Panel ---------- */
const kind=d=>d.source==='wave'?['wave']:d.source==='hand'?['hand']:d.source==='beat'?['beat','music']:['music'];
const midiName=m=>m?(m.kind==='knob'?'knob ':'key ')+m.number:'';
function refresh(){
 for(const {b,label,id}of buttons){const d=forControl(id);label.classList.toggle('driven',!!d?.enabled);const text=(d?'Change':'Add')+' movement for '+D.targets[id].label.toLowerCase();b.title=text;b.setAttribute('aria-label',text)}
 const d=current();if(!d){if(!panel.hidden)close();return board()}const t=D.targets[d.target],shows=kind(d),needs=!['wave','hand'].includes(d.source);
 by('driveName').textContent=t.label;by('driveSource').value=d.source;by('driveScopeRow').hidden=t.area!=='layer';by('driveScope').value=d.scope==='visuals'?'visuals':'one';
 for(const [id,v]of [['driveLow',d.low],['driveHigh',d.high]]){const e=by(id);e.min=t.min;e.max=t.max;e.step=t.max-t.min>5?1:.01;if(document.activeElement!==e)e.value=v}
 for(const [id,v]of [['driveWave',d.wave],['driveBeats',d.beats],['drivePhase',Math.round(d.phase*100)],['driveDivision',d.division],['driveSmooth',Math.round(d.smooth*100)]])if(document.activeElement!==by(id))by(id).value=v;
 for(const e of panel.querySelectorAll('[data-drive]'))e.hidden=!shows.includes(e.dataset.drive);
 by('driveFader').value=live.get(d.id)??d.rest;by('driveRecord').textContent=recording===d.id?'Stop recording':'Record moves';by('driveRecord').setAttribute('aria-pressed',recording===d.id);by('driveClear').disabled=!d.points.length;by('driveLearn').textContent=learning?'Turn a knob now…':d.midi?'Using '+midiName(d.midi):'Use a MIDI knob…';
 by('driveSwitch').textContent=d.enabled?'Pause it':'Turn it on';
 const hits=d.source==='kick'||d.source==='snare'||d.source==='fill',found=(project.musicControls?.cues||[]).some(c=>c.kind===d.source);
 by('driveHelp').textContent=needs&&d.source!=='beat'&&!hits&&!project.analysis?'Add music first, then this follows it.':hits&&!found?'Mark some '+D.sources[d.source].toLowerCase()+' in Song sections first.':d.source==='hand'?recording===d.id?'Move the slider or knob while the film plays.':d.points.length?'Your recorded moves play back here and in exports.':'Move it to set a resting place, or record moves as the film plays.':'';
 JagoLook.dress(panel);JagoLook.fill(panel);paint();board();
}
function paint(){
 const d=current();if(!d||panel.hidden)return;const c=by('driveView'),g=c.getContext('2d'),w=c.width,h=c.height,css=getComputedStyle(panel),span=Math.min(project.duration,16),from=Math.max(0,Math.min(project.duration-span,time-span/2)),y=v=>h-12-v*(h-24);
 g.clearRect(0,0,w,h);g.strokeStyle=css.color;g.globalAlpha=d.enabled?1:.35;g.lineWidth=4;g.lineJoin='round';g.beginPath();for(let x=0;x<=w;x+=2)g.lineTo(x,y(D.level(project,d,from+x/w*span)));g.stroke();
 const x=(time-from)/span*w,v=live.get(d.id)??D.level(project,d,time);g.globalAlpha=.3;g.lineWidth=2;g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke();g.globalAlpha=1;g.fillStyle='#f2b12c';g.beginPath();g.arc(Math.max(9,Math.min(w-9,x)),y(v),9,0,7);g.fill();c.setAttribute('aria-label',D.targets[d.target].label+' is now '+(d.low+(d.high-d.low)*v).toFixed(2));
}
const on=(id,fn,live=false)=>{const e=by(id);e.addEventListener('change',()=>fn(e,true));if(live)e.addEventListener('input',()=>{if(e.value!=='')fn(e,false)})};
let held=false;const live1=(id,fn)=>{const e=by(id);e.addEventListener('input',()=>{if(e.value==='')return;if(!held){checkpoint();held=true}patch(fn(Number(e.value)),false)});e.addEventListener('change',()=>{if(held){held=false;return}patch(fn(Number(e.value)))})};
on('driveSource',e=>{stopRecording();live.delete(openID);patch({source:e.value})});on('driveScope',e=>patch({scope:e.value==='visuals'?'visuals':selected||current().scope}));on('driveWave',e=>patch({wave:e.value}));on('driveDivision',e=>patch({division:+e.value}));
live1('driveLow',v=>({low:v}));live1('driveHigh',v=>({high:v}));live1('driveBeats',v=>({beats:v}));live1('drivePhase',v=>({phase:v/100}));live1('driveSmooth',v=>({smooth:v/100}));
by('driveSwitch').onclick=()=>patch({enabled:!current().enabled});by('driveRemove').onclick=()=>{const id=openID;close();edit(list=>list.splice(list.findIndex(d=>d.id===id),1))};by('driveClear').onclick=()=>patch({points:[]});

/* ---------- By hand ---------- */
// Only a drive being moved right now uses its live position; everything else reads the project.
globalThis.PulseDriveLive=d=>exporting?undefined:live.get(d.id);
let settle=0;
function move(id,v){
 const d=drives().find(x=>x.id===id);if(!d)return;live.set(id,v);
 if(recording===id&&playing)take.push([time,v]);
 else if(!d.points.length){clearTimeout(settle);if(!held){checkpoint();held=true}project.drives=D.normalise(drives().map(x=>x.id===id?{...x,rest:v}:x));settle=setTimeout(()=>{held=false;live.delete(id);mark();refresh()},350)}
 else{clearTimeout(settle);settle=setTimeout(()=>{if(recording!==id){live.delete(id);draw();refresh()}},500)}
 if(!playing)draw();if(id===openID){by('driveFader').value=v;paint()}
}
let take=[];
by('driveFader').oninput=e=>move(openID,Number(e.target.value));
function stopRecording(){
 if(!recording)return;const id=recording,points=take;recording=null;take=[];live.delete(id);clearInterval(watch);
 if(points.length>1){const from=points[0][0],to=points.at(-1)[0];edit(list=>{const d=list.find(x=>x.id===id);if(d)d.points=[...d.points.filter(p=>p[0]<from||p[0]>to),...D.thin(points)]});status('Moves recorded.')}else refresh();
}
let watch=0;
by('driveRecord').onclick=async()=>{
 if(recording){stopRecording();pause();return}
 const id=openID,start=live.get(id)??Number(by('driveFader').value);recording=id;take=[];live.set(id,start);refresh();if(!playing)await play();let last=time,seen=playing;
 // Holding still counts as a move, and the take ends with the film.
 watch=setInterval(()=>{if(!recording)return;seen||=playing;if(seen&&!playing||time<last-.05)return stopRecording();if(playing){last=time;if(!take.length||time-take.at(-1)[0]>.06)take.push([time,live.get(id)??start])}},60);
};

/* ---------- MIDI ---------- */
function heard(e){
 const [code,number,amount=0]=e.data||[],type=code>>4,channel=code&15;if(type!==11&&type!==9&&type!==8)return;const message={kind:type===11?'knob':'note',channel,number},v=type===8?0:amount/127;
 if(learning&&current()){learning=false;patch({midi:message,source:'hand'});status('Now using '+midiName(message)+'.')}
 for(const d of drives())if(d.midi&&d.source==='hand'&&d.midi.kind===message.kind&&d.midi.number===number&&d.midi.channel===channel)move(d.id,v);
}
async function listen(){
 if(midi)return true;if(!navigator.requestMIDIAccess)throw Error('MIDI needs Edge, Chrome or the Windows app.');
 try{midi=await navigator.requestMIDIAccess()}catch{throw Error('MIDI was not allowed. You can still record with the slider.')}
 const plug=()=>{for(const i of midi.inputs.values())i.onmidimessage=heard};midi.onstatechange=plug;plug();return true;
}
by('driveLearn').onclick=async()=>{if(learning){learning=false;return refresh()}try{await listen();if(![...midi.inputs.values()].length)throw Error('No MIDI controller found. Plug one in and try again.');learning=true;refresh();by('driveHelp').textContent='Turn the knob or press the key you want to use.'}catch(e){by('driveHelp').textContent=e.message}};

/* ---------- Every moving control, in Music ---------- */
const listing=document.createElement('div');listing.id='driveBoard';
function board(){
 const rows=drives().map(d=>{const b=document.createElement('button');b.className='btn drive-row';const where=d.scope==='visuals'||d.scope==='all'?'':project.scenes.flatMap(s=>s.layers).find(l=>l.id===d.scope)?.name||'missing layer';b.textContent=D.targets[d.target].label+(where?' of '+where:'')+' follows '+(d.source==='wave'?'a wave':d.source==='hand'?'your hand':D.sources[d.source].toLowerCase())+(d.enabled?'':' (paused)');b.onclick=()=>{const at=project.scenes.findIndex(s=>s.layers.some(l=>l.id===d.scope));if(at>=0){if(at!==sceneIndex)seek(project.scenes.slice(0,at).reduce((n,s)=>n+s.duration,0)+.05);selected=d.scope;sync()}openID=d.id;panel.hidden=false;refresh()};return b});
 const add=document.createElement('select');add.setAttribute('aria-label','Add a moving control');add.append(new Option('Add one…',''));for(const [id,x]of Object.entries(D.targets))if(x.area!=='layer'&&(x.area!=='visual'||project.scenes.some(s=>s.experimental?.enabled)))add.append(new Option(x.label,id));add.onchange=()=>add.value&&openFor(add.value);
 listing.replaceChildren(...(rows.length?rows:[Object.assign(document.createElement('p'),{className:'help',textContent:'Hover over a control, such as Size or Glow, and press its wave to make it move with the music.'})]),add);
}
const syncBefore=sync;sync=function(){syncBefore();const d=current();if(d&&D.targets[d.target].area==='layer'&&selected&&d.scope!==selected&&d.scope!=='visuals')close();refresh()};
const drawBefore=draw;draw=function(){drawBefore();if(!panel.hidden){cancelAnimationFrame(view);view=requestAnimationFrame(paint)}};
if(drives().some(d=>d.midi))listen().catch(()=>{});
window.PulseDrivesUI={open:openFor,close,board:listing,heard,refresh};refresh();
})();
