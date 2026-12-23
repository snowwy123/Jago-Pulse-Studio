// SPDX-License-Identifier: MIT
// Send and receive for Pulse. A scene, a film loop or single layers go out as frames; stills and loops
// from the other studios arrive as layers. Music from Sound keeps its own window with timing choices.
{
// Frames join into one animated PNG, which Pulse already plays against the timeline.
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?n>>>1^0xedb88320:n>>>1;return n}),crc=bytes=>{let c=~0;for(const b of bytes)c=crcTable[(c^b)&255]^c>>>8;return ~c>>>0};
const u32=n=>[n>>>24&255,n>>>16&255,n>>>8&255,n&255],bytesOf=src=>Uint8Array.from(atob(src.split(',')[1]),c=>c.charCodeAt(0));
function chunk(type,data){const body=new Uint8Array(4+data.length);body.set([...type].map(c=>c.charCodeAt(0)));body.set(data,4);const out=new Uint8Array(12+data.length);out.set(u32(data.length));out.set(body,4);out.set(u32(crc(body)),8+data.length);return out}
function parts(bytes){const v=new DataView(bytes.buffer,bytes.byteOffset),out=[];for(let p=8;p+12<=bytes.length;){const n=v.getUint32(p);out.push({type:String.fromCharCode(...bytes.subarray(p+4,p+8)),data:bytes.subarray(p+8,p+8+n)});p+=12+n}return out}
function animate(frames,width,height){
 let order=0,header='';const out=[new Uint8Array([137,80,78,71,13,10,26,10])];
 frames.forEach((f,i)=>{const all=parts(bytesOf(f.src)),head=all.find(c=>c.type==='IHDR').data;if(!i){header=String(head);out.push(chunk('IHDR',head),chunk('acTL',new Uint8Array([...u32(frames.length),0,0,0,0])))}else if(String(head)!==header)throw Error('The frames in this loop do not match each other.');
  out.push(chunk('fcTL',new Uint8Array([...u32(order++),...u32(width),...u32(height),...u32(0),...u32(0),...[Math.round(f.duration*1000),1000].flatMap(n=>[n>>>8&255,n&255]),0,0])));
  for(const c of all.filter(c=>c.type==='IDAT'))if(!i)out.push(chunk('IDAT',c.data));else{const d=new Uint8Array(c.data.length+4);d.set(u32(order++));d.set(c.data,4);out.push(chunk('fdAT',d))}});
 out.push(chunk('IEND',new Uint8Array(0)));return new Blob(out,{type:'image/png'});
}
const key=(p,l)=>JagoSuite.key(p,l),drawnLayers=()=>scene().layers.filter(l=>!l.hidden);
const start=()=>project.scenes.slice(0,sceneIndex).reduce((n,s)=>n+s.duration,0),whole=()=>project.duration<=12;
const adapter={
 id:'pulse',lastSource:null,ready:()=>JagoSuite.waitReady(()=>assetLoadSerial<=completedAssetLoadSerial&&!!project),seconds:()=>Math.max(.25,Math.min(12,whole()?project.duration:scene().duration)),
 separateLabel:'Each layer of this scene',canSeparate:()=>drawnLayers().length+(scene().experimental?.enabled?1:0)>1,hasLinked:p=>project.scenes.some(s=>s.layers.some(l=>p.layers.some(x=>l.suiteKey===key(p,x)))),
 receivePurposes:[['scene','A layer in this scene'],['every','A layer in every scene'],['new','A scene of its own']],
 note:'A still sends the moment on screen. A loop starts with the film, or with this scene when the film is longer than 12 seconds.',
 async export(o){
  if(exporting)throw Error('Let the current export finish first.');pause();const [width,height]=JagoSuite.dimensions(project.width,project.height,o.maxEdge),base={...P.validate(project),width,height,transparent:o.alpha},current=scene(),only=(layers,visual)=>({...base,transparent:true,overlays:[],captions:[],scenes:base.scenes.map((s,i)=>i===sceneIndex?{...s,layers,overlays:[],experimental:visual?s.experimental:null}:s)});
  let plans=[{id:'film',name:project.name,film:base}];const mine=base.scenes[sceneIndex].layers.filter(l=>!l.hidden);
  if(o.scope==='selected'){if(!layer())throw Error('Select a layer first.');plans=[{id:selected,name:layer().name,film:only(mine.filter(l=>l.id===selected),false)}]}
  else if(o.separate)plans=[...(current.experimental?.enabled?[{id:current.id+'-visual',name:current.name+' visual',film:only([],true)}]:[]),...mine.map(l=>({id:l.id,name:l.name,film:only([l],false)}))];
  if(plans.length>12)throw Error('Send up to 12 layers at once, or send one picture.');if(width*height*plans.length*o.count>96000000)throw Error('Choose a smaller size, fewer frames or one picture.');
  const inScene=o.scope==='selected'||o.separate,from=o.count===1?time:inScene||!whole()?start():0,end=inScene?start()+current.duration:project.duration,layers=[],target=document.createElement('canvas'),flat=document.createElement('canvas');exporting=true;
  try{for(const plan of plans){const frames=[];PulseExperimental.reset?.();for(let i=0;i<o.count;i++){const t=Math.min(end-1e-6,from+(i*o.seconds/o.count)%Math.max(.001,end-from));await PulseExperimental.prepareFrame?.(target,plan.film,t,images,()=>false,audioBuffer);P.render(target,plan.film,t,images,null);flat.width=width;flat.height=height;flat.getContext('2d').drawImage(target,0,0);frames.push({time:i*o.seconds/o.count,duration:o.seconds/o.count,src:flat.toDataURL('image/png')});o.progress(layers.length*o.count+i+1,plans.length*o.count);await JagoSuite.yield()}layers.push({id:plan.id,name:String(plan.name||'Pulse').slice(0,160),blend:'source-over',frames})}}finally{PulseExperimental.releaseFrameCanvas?.(target);exporting=false;draw()}
  const music=document.getElementById('suiteMusic'),audio=[];if(o.count>1&&music?.checked&&audioBuffer){const bytes=PulseWorkflow.wave(audioBuffer,from+(project.audioStart||0),o.seconds,project.gain??.8),src=await dataURL(new Blob([bytes],{type:'audio/wav'}));audio.push({name:(project.audio?.name||project.name).slice(0,160),src,seconds:o.seconds})}
  project.suiteProjectId=JagoSuite.identity(project.suiteProjectId);
  return {format:'jago-studio-transfer',version:1,id:crypto.randomUUID(),sourceStudio:'pulse',sourceProjectId:project.suiteProjectId,name:project.name.slice(0,160),width,height,seconds:o.seconds,frameRate:o.count/o.seconds,layers,...(audio.length?{audio}:{}),original:o.original?{studio:'pulse',extension:'.jagopulse',data:snapshot()}:null};
 },
 async accept(p){if(p.sourceStudio!=='music')return false;await PulseSoundImport.receive(p);return true},
 async import(p,o){
  if(exporting)throw Error('Let the current export finish first.');const made=[];
  for(const l of p.layers){let data=l.frames[0].src;await JagoSuite.decode(data);if(l.frames.length>1)data=await dataURL(animate(l.frames,p.width,p.height));if(data.length>21e6)throw Error('This loop is too large for Pulse. Send a smaller size or fewer frames.');made.push({l,key:key(p,l),asset:{id:'asset-'+crypto.randomUUID(),kind:'image',name:l.name.slice(0,160),data}})}
  const incoming=JSON.parse(JSON.stringify(snapshot()));if(incoming.assets.length+made.length>80)throw Error('This film already holds 80 pictures and fonts. Remove some first.');
  const fit=Math.min(1,(p.width/p.height)/(incoming.width/incoming.height)),put=(s,m)=>{const old=o.mode==='update'?s.layers.find(l=>l.suiteKey===m.key):null;if(old){old.assetId=m.asset.id;return old.id}if(o.mode==='update')return null;if(s.locked)throw Error('Unlock '+s.name+' first.');if(s.layers.length>=40)throw Error(s.name+' already has 40 layers.');const layer=P.layer('sent-'+crypto.randomUUID(),'image',{assetId:m.asset.id,name:m.asset.name,motion:'still',aboveVisual:true,x:.5,y:.5,size:Math.min(1,.9*Math.max(fit,.2))});layer.suiteKey=m.key;s.layers.push(layer);return layer.id};
  let next=incoming,at=sceneIndex,chosen=null;
  if(o.mode==='new'){next=P.create();Object.assign(next,{name:p.name,width:Math.max(240,p.width),height:Math.max(240,p.height),scenes:[]})}
  if(o.mode==='new'||o.purpose==='new'&&o.mode!=='update'){const scene={id:'scene-'+crypto.randomUUID(),name:p.name.slice(0,80)||'Artwork',duration:Math.max(p.seconds,p.layers[0].frames.length>1?p.seconds:4),background:o.mode==='new'?'#14252b':incoming.scenes[at].background,layers:[]};next.scenes.splice(at=o.mode==='new'?0:at+1,0,scene);if(next.scenes.length>64)throw Error('This film already has 64 scenes.')}
  next.assets=[...(next.assets||[]),...made.map(m=>m.asset)];
  const into=o.mode==='update'||o.purpose==='every'&&o.mode==='add'?next.scenes.filter(s=>o.mode==='update'||!s.locked):[next.scenes[at]];for(const s of into)for(const m of made)chosen=put(s,m)||chosen;
  next.duration=next.scenes.reduce((n,s)=>n+s.duration,0);const checked=P.validate(next);checkpoint();project=checked;sceneIndex=Math.min(at,checked.scenes.length-1);time=start();selected=scene().layers.some(l=>l.id===chosen)?chosen:null;await loadAssets();mark();sync();adapter.lastSource=p.sourceStudio;status('Artwork from '+p.sourceStudio+' added.');
 },
 async attachAudio(items){if(project.audio){status('Your own music stays. The sound that came with this artwork was left out.');return}const a=items[0],blob=await(await fetch(a.src)).blob();await importFiles([new File([blob],/\.\w+$/.test(a.name)?a.name:a.name+'.wav',{type:blob.type})])},
 configureSend(){let row=document.getElementById('suiteMusic')?.closest('label');if(!row){row=document.createElement('label');row.className='suite-check';row.innerHTML='<input id="suiteMusic" type="checkbox" checked> Include its music';document.getElementById('suiteFPS').closest('label').after(row);document.getElementById('suiteDialog').addEventListener('change',()=>row.hidden=!audioBuffer||document.getElementById('suiteType').value==='still');const files=document.createElement('button');files.textContent='Files for other programs…';files.onclick=()=>{document.getElementById('suiteDialog').close();document.getElementById('outputRoutesButton').click()};document.getElementById('suiteOpenFile').after(files)}row.hidden=!audioBuffer||document.getElementById('suiteType').value==='still'},
 configureReceive(){document.querySelector('#suiteImportMode').onchange=e=>{document.getElementById('suitePurpose').closest('label').hidden=e.target.value!=='add'};document.querySelector('#suiteImportMode').dispatchEvent(new Event('change'))},
 pauseWorkspace:()=>pause(),captureDocument:()=>JagoSession.capture().then(d=>d.document),restoreDocument:d=>JagoSession.restore(d)
};
// Pulse keeps its own project window and Workscape session, so only the send part is registered.
const session=window.JagoSession;window.JagoSession=undefined;JagoSuite.register(adapter);window.JagoSession=session;adapter.studio='pulse';
if(window.chrome?.webview)chrome.webview.addEventListener('message',e=>{if(e.data?.type==='pulse-transfer-error')status('Send: '+e.data.message)});
const files=PulseApp.importFiles;importFiles=async incoming=>{const list=[...incoming],sent=list.length===1&&/\.jagotransfer$/i.test(list[0].name)?list[0]:null;if(!sent)return files(incoming);try{if(sent.size>110e6)throw Error('Choose a file below 110 MB.');await JagoSuite.receive(JSON.parse(await sent.text()))}catch(e){status('Send: '+e.message)}};PulseApp.importFiles=importFiles;
window.PulseSend={animate,adapter};
}
