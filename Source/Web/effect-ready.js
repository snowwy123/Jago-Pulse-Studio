// SPDX-License-Identifier: MIT
// Starts graphics effects before they are drawn. A drawer always asks for its effect with finish(): one that was started early
// is ready, and one that was not is prepared there and then, exactly as before.
(function(root){'use strict';
const started=new WeakMap(),builders={},list=gl=>{let m=started.get(gl);if(!m)started.set(gl,m=new Map());return m;};
function start(gl,vertex,fragment){const all=list(gl),key=vertex+'\0'+fragment;let item=all.get(key);if(!item){const program=gl.createProgram(),shaders=[[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]].map(([kind,code])=>{const s=gl.createShader(kind);gl.shaderSource(s,code);gl.compileShader(s);gl.attachShader(program,s);return s;});gl.linkProgram(program);all.set(key,item={gl,program,shaders});}return item;}
function finish(gl,vertex,fragment,label=''){const item=start(gl,vertex,fragment),{program,shaders}=item;list(gl).delete(vertex+'\0'+fragment);try{if(!gl.getProgramParameter(program,gl.LINK_STATUS)){const wrong=shaders.find(s=>!gl.getShaderParameter(s,gl.COMPILE_STATUS)),reason=label+(wrong?gl.getShaderInfoLog(wrong):gl.getProgramInfoLog(program));gl.deleteProgram(program);throw Error(reason);}return program;}finally{shaders.forEach(s=>gl.deleteShader(s));}}
// Every visual a composition uses, including layers.
function settings(p){const E=root.PulseExperimental,out=[];for(const scene of p?.scenes||[]){const x=scene.experimental;if(!x||x.enabled===false)continue;for(const s of [x,...(x.stack?.layers||[]).filter(l=>!l.hidden).map(l=>l.settings)])if(s&&s.enabled!==false)out.push(E.normalise(s,true));}return out;}
// builders[engine](settings, project) returns the effects it started. prepare() resolves when they can be drawn without a pause.
async function prepare(...projects){const items=[];for(const p of projects)for(const s of settings(p))try{items.push(...builders[s.engine]?.(s,p)||[]);}catch{/* drawing reports what is wrong */}
 const groups=new Map();for(const {gl,program}of items)groups.set(gl,[...groups.get(gl)||[],program]);await Promise.all([...groups].map(([gl,programs])=>root.JagoReady?.programs(gl,programs)));return items.length;}
builders.field=s=>s.scenery?.framing==='landscape'?root.PulseImplicitField?.warm()||[]:[];
root.PulseEffects={start,finish,builders,prepare};
})(typeof globalThis!=='undefined'?globalThis:this);
