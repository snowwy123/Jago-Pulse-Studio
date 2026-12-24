// SPDX-License-Identifier: MIT
const test=require('node:test'),assert=require('node:assert/strict');
const Cat=require('../Web/catalogue.js'),Field=require('../Web/pattern-fields.js'),New=require('../Web/new-fields.js');
const recorder=()=>{const log=[];return{log,g:new Proxy({globalAlpha:1},{get:(o,k)=>k in o?o[k]:k==='createLinearGradient'?()=>({addColorStop(){}}):(...a)=>{for(const v of a)if(typeof v==='number'&&!Number.isFinite(v))throw Error(String(k)+' got '+a);log.push([k,...a])},set:(o,k,v)=>{o[k]=v;log.push([k,v]);return true}})}};
test('every rule-drawn family is in the chooser with three looks',()=>{for(const k of Field.kinds){assert.ok(New.kinds.includes(k));assert.equal(Cat.families.find(f=>f.shape===k)?.looks.length,3,k)}});
test('the same moment always draws the same picture, and the clock and beats change it',()=>{
 const beats=Array.from({length:40},(_,i)=>({time:i/2,strength:1})),p={width:1280,height:720,duration:20,bpm:120,analysis:{step:.05,beats}};
 for(const shape of Field.kinds.filter(k=>!['attractor','hyperbolic'].includes(k)))for(const substyle of ['round','angular','woven']){const draw=t=>{const r=recorder();Field.paint(r.g,{shape,substyle,coverage:'frame',color:'#ff8800',secondColour:'#0088ff',variant:7},p,t);return JSON.stringify(r.log)};
  const a=draw(3.1);assert.ok(a.length>2000,shape);draw(9);assert.equal(draw(3.1),a,shape+' repeats');assert.notEqual(draw(6.2),a,shape+' moves')}});
