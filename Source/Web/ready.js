// SPDX-License-Identifier: MIT
// Graphics effects can take up to a second to prepare. JagoReady lets a studio start that work early and carry on until it is
// done, and shows a small moving notice for any wait a person would notice.
(()=>{'use strict';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// Some browsers cannot say when an effect is ready without stopping the page. A helper thread asks instead: the graphics card
// answers in turn, so its reply means the work sent before it has finished.
let helper=null,serial=0;const asked=new Map();
function ask(){
 if(helper===null)try{
  const url=URL.createObjectURL(new Blob([`let gl=null;try{gl=new OffscreenCanvas(1,1).getContext('webgl')}catch{}onmessage=e=>{if(gl)gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));postMessage(e.data)}`],{type:'text/javascript'}));
  helper=new Worker(url);helper.onmessage=e=>{asked.get(e.data)?.();asked.delete(e.data)};helper.onerror=()=>{helper=false;for(const done of asked.values())done();asked.clear()};
 }catch{helper=false}
 if(!helper)return Promise.resolve();
 return new Promise(done=>{const id=++serial;asked.set(id,done);setTimeout(()=>{asked.delete(id);done()},8000);helper.postMessage(id)});
}
// Resolves once the given programs, already sent for linking, can be used without a pause. It never rejects.
async function programs(gl,list){
 if(!gl||gl.isContextLost())return;const known=gl.getExtension('KHR_parallel_shader_compile');
 if(!known){gl.flush();await ask();return}
 const until=performance.now()+8000;while(performance.now()<until&&!gl.isContextLost()&&list.some(p=>!gl.getProgramParameter(p,known.COMPLETION_STATUS_KHR)))await sleep(8);
}
// Shows the notice while a promise is unsettled, but only when it takes longer than a moment.
let box=null,open=[];
function show(){
 const text=open.at(-1)?.text;if(!text){box?.remove();box=null;return}
 if(!box){box=document.createElement('div');box.id='jagoWait';box.setAttribute('role','status');box.innerHTML='<style>#jagoWait{all:unset;position:fixed;z-index:2147483000;left:50%;top:76px;transform:translateX(-50%);display:flex;align-items:center;gap:12px;padding:11px 18px 11px 14px;border-radius:12px;background:var(--j-on,#14252b);color:var(--j-onText,#fff);font:600 15px "Albert Sans",system-ui,sans-serif;pointer-events:none;box-shadow:0 6px 24px #0003}#jagoWait i{width:18px;height:18px;border-radius:50%;border:3px solid currentColor;border-right-color:transparent;box-sizing:border-box;will-change:transform;animation:jagoWait .8s linear infinite}@keyframes jagoWait{to{transform:rotate(1turn)}}@media(prefers-reduced-motion:reduce){#jagoWait i{animation-duration:3s}}</style><i></i><span></span>';document.body.append(box);if(box.showPopover)try{box.popover='manual';box.showPopover()}catch{}}
 box.lastChild.textContent=text;
}
async function wait(text,work,after=300){
 const item={text};let seen=0;const timer=setTimeout(()=>{seen=performance.now();open.push(item);show()},after);
 try{return await work}finally{clearTimeout(timer);if(seen){const left=400-(performance.now()-seen);if(left>0)await sleep(left);open=open.filter(o=>o!==item);show()}}
}
window.JagoReady={programs,wait};
})();
