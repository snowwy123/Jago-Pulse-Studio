// SPDX-License-Identifier: MIT
// Send and receive for Pulse. A scene, a film loop or single layers go out as frames; stills and loops
// from the other studios arrive as layers. Music from Sound keeps its own window with timing choices.
{
// Loops arrive as clips, frame for frame, so printed dots keep their exact pixels.
const bytesOf=src=>Uint8Array.from(atob(src.split(',')[1]),c=>c.charCodeAt(0));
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
  for(const l of p.layers){let data=l.frames[0].src;await JagoSuite.decode(data);let asset;if(l.frames.length>1){const blobs=l.frames.map(f=>new Blob([bytesOf(f.src)],{type:'image/png'}));if(blobs.reduce((n,b)=>n+b.size,0)>PulseClips.LIMITS.data)throw Error('This loop is too large for Pulse. Send a smaller size or fewer frames.');asset=await PulseClipImport.asset(l.name,blobs,p.width,p.height,l.frames.reduce((n,f)=>n+f.duration,0)||p.seconds)}else asset={id:'asset-'+crypto.randomUUID(),kind:'image',name:l.name.slice(0,160),data};made.push({l,key:key(p,l),asset})}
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
window.PulseSend={adapter};
}
